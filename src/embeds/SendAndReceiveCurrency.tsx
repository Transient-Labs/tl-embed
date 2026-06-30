import { web3Config } from "@/components/Web3Provider";
import { Address } from "@/lib/types";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { formatUnits, parseAbi, zeroAddress } from "viem";
import { useAccount } from "wagmi";
import {
  readContract,
  readContracts,
  switchChain,
  waitForTransactionReceipt,
  writeContract,
} from "wagmi/actions";
import { Caption, Paragraph } from "@/components/ui/typography";
import { Button } from "@/components/ui/button";
import { useModal } from "connectkit";
import { Component } from "@/components/Component";
import { toast } from "sonner";
import { knownPhrases } from "@/lib/constants";
import { triggerSNRCurrencyRedemption } from "@/lib/events";
import { Wrapper } from "@/components/Wrapper";
import { TransactingDialog } from "@/components/TransactingDialog";
import Counter from "@/components/Counter";
import {
  abbreviateAddress,
  chainIdToBlockExplorer,
  chainIdToName,
} from "@/lib/utils";

const SendAndReceiveCurrencyComponent = ({
  chainId,
  contractAddress,
  refreshInterval,
}: {
  chainId: number;
  contractAddress: string;
  refreshInterval: number;
}) => {
  const maxRedemptionsPerTransaction = 50;
  const { address, chainId: currentChainId } = useAccount();
  const { setOpen: openCkModal } = useModal();
  const [redemptionState, setRedemptionState] = useState<
    "NA" | "NOT OPEN" | "OPEN" | "ENDED"
  >("NA");
  const [possibleRedemptions, setPossibleRedemptions] = useState(0);
  const [numRedemptions, setNumRedemptions] = useState(1);
  const [transacting, setTransacting] = useState(false);

  const { data: redemptionData, refetch: refetchRedemptionData } = useQuery({
    queryKey: [chainId, contractAddress, "snr-currency"],
    queryFn: async () => {
      const r = await readContract(web3Config, {
        address: contractAddress as Address,
        abi: parseAbi([
          "function settings() view returns ((bool open, bool finalized, address inputContractAddress, uint256 inputTokenId, uint64 inputTokenAmount, address currencyAddress, uint256 valuePerRedemption, uint64 maxRedemptions, uint64 numRedeemed, uint64 openAt, uint64 duration))",
        ]),
        functionName: "settings",
        chainId,
      });

      // set states
      if (!r.open) {
        setRedemptionState("NOT OPEN");
      } else if (r.finalized || r.numRedeemed === r.maxRedemptions) {
        setRedemptionState("ENDED");
      } else {
        setRedemptionState("OPEN");
      }

      return r;
    },
    refetchInterval: refreshInterval < 1000 ? 1000 : refreshInterval,
    refetchOnWindowFocus: true,
  });

  const { data: currencyData, refetch: refetchCurrencyData } = useQuery({
    queryKey: [chainId, contractAddress, "currency-data"],
    queryFn: async () => {
      if (!redemptionData) return undefined;
      if (redemptionData.currencyAddress === zeroAddress) {
        return {
          symbol: "ETH",
          decimals: 18,
        };
      }
      const r = await readContracts(web3Config, {
        contracts: [
          {
            address: redemptionData.currencyAddress,
            abi: parseAbi(["function symbol() returns (string)"]),
            functionName: "symbol",
            chainId,
          },
          {
            address: redemptionData.currencyAddress,
            abi: parseAbi(["function decimals() returns (uint256)"]),
            functionName: "decimals",
            chainId,
          },
        ],
      });

      if (r[0].error || r[1].error) return undefined;

      return {
        symbol: r[0].result,
        decimals: Number(r[1].result),
      };
    },
    refetchInterval: refreshInterval < 1000 ? 1000 : refreshInterval,
    enabled: !!redemptionData,
  });

  const { data: inputTokenBalance, refetch: refetchInputTokenBalance } =
    useQuery({
      queryKey: [chainId, contractAddress, address, "input-token-balance"],
      queryFn: async () => {
        if (!redemptionData) return undefined;
        const balance = await readContract(web3Config, {
          address: redemptionData.inputContractAddress,
          abi: parseAbi([
            "function balanceOf(address user, uint256 tokenId) view returns (uint256)",
          ]),
          functionName: "balanceOf",
          args: [address || zeroAddress, redemptionData.inputTokenId],
          chainId,
        });

        const possibleNumRedemptions = Math.floor(
          Number(balance) / Number(redemptionData.inputTokenAmount)
        );

        setPossibleRedemptions(possibleNumRedemptions);

        return balance;
      },
      refetchInterval: refreshInterval < 1000 ? 1000 : refreshInterval,
      enabled: !!address && !!redemptionData,
    });

  const refetchAll = () => {
    refetchRedemptionData();
    refetchCurrencyData();
    refetchInputTokenBalance();
  };

  async function redeem() {
    if (!address) return;
    if (!redemptionData) return;

    if (currentChainId !== chainId) {
      try {
        await switchChain(web3Config, { chainId });
      } catch {
        toast.error("Something when wrong when trying to switch chains");
      }
    }

    try {
      setTransacting(true);
      const txHash = await writeContract(web3Config, {
        address: redemptionData.inputContractAddress as Address,
        abi: parseAbi([
          "function safeBatchTransferFrom(address from, address to, uint256[] tokenIds, uint256[] amounts, bytes data)",
        ]),
        functionName: "safeBatchTransferFrom",
        args: [
          address,
          contractAddress as Address,
          Array(numRedemptions).fill(redemptionData.inputTokenId),
          Array(numRedemptions).fill(redemptionData.inputTokenAmount),
          "0x",
        ],
        chainId,
      });

      const { status } = await waitForTransactionReceipt(web3Config, {
        hash: txHash,
        chainId,
      });

      setTimeout(() => setTransacting(false), 500);

      if (status === "reverted") {
        toast.error("Transaction reverted, please try again");
      } else {
        toast.success("Transaction succeeded!");
        triggerSNRCurrencyRedemption({
          sender: address,
          chainId,
          contractAddress: contractAddress as Address,
          numRedemptions: numRedemptions,
        });
        refetchAll();
        setNumRedemptions(1);
      }
    } catch (e) {
      setTransacting(false);
      // @ts-ignore
      if (!knownPhrases.some((phrase) => e.message.includes(phrase.phrase))) {
        // @ts-ignore
        toast.error(e.message);
      } else {
        knownPhrases.forEach((phrase) => {
          // @ts-ignore
          if (e.message.includes(phrase.phrase) && phrase.message) {
            toast.error(phrase.message);
          }
        });
      }
    }
  }

  const redemptionLimit = useMemo(() => {
    if (!redemptionData) return 0;
    const numRemaining =
      Number(redemptionData.maxRedemptions) -
      Number(redemptionData.numRedeemed);

    return Math.min(
      numRemaining,
      possibleRedemptions,
      maxRedemptionsPerTransaction
    );
  }, [redemptionData, possibleRedemptions, maxRedemptionsPerTransaction]);

  const redemptionDisabled = useMemo(() => {
    return (
      possibleRedemptions === 0 ||
      !redemptionData ||
      !redemptionData.open ||
      redemptionData.finalized ||
      redemptionData.numRedeemed === redemptionData.maxRedemptions ||
      transacting
    );
  }, [redemptionData, transacting, possibleRedemptions]);

  const redemptionDisabledText = useMemo(() => {
    if (possibleRedemptions === 0) {
      return "You do not own enough tokens.";
    } else if (redemptionData?.numRedeemed === redemptionData?.maxRedemptions) {
      return "No more redemptions remaining";
    } else {
      return "";
    }
  }, [redemptionData, possibleRedemptions]);

  return redemptionState !== "NA" && redemptionData ? (
    <Wrapper className="tl-snr-root">
      <div className="flex flex-col gap-y-4 tl-snr-redemption-data-container">
        <Paragraph className="font-bold tl-snr-section-title">
          Redemption Info
        </Paragraph>
        <Caption>
          Stage:{" "}
          <span className="font-bold tl-snr-data-span">{redemptionState}</span>
        </Caption>
        <Caption>
          Max Redemptions:{" "}
          <span className="font-bold tl-snr-data-span">
            {redemptionData.maxRedemptions.toString()}
          </span>
        </Caption>
        <Caption>
          Number Redeemed:{" "}
          <span className="font-bold tl-snr-data-span">
            {redemptionData.numRedeemed.toString()}
          </span>
        </Caption>
        {redemptionData.currencyAddress !== zeroAddress && (
          <Caption>
            Contract Address:{" "}
            <a
              href={`${chainIdToBlockExplorer(chainId)}/address/${
                redemptionData.currencyAddress
              }`}
              target="_blank"
              className="font-bold underline underline-offset-2 tl-snr-link"
            >
              {abbreviateAddress(redemptionData.currencyAddress)}
            </a>
          </Caption>
        )}
        <Caption>
          Value per Redemption:{" "}
          <span className="font-bold tl-snr-data-span">
            {formatUnits(
              redemptionData.valuePerRedemption,
              currencyData?.decimals || 18
            )}{" "}
            {currencyData?.symbol || "ETH"}
          </span>
        </Caption>
        <Caption>
          {redemptionData.inputTokenAmount.toString()}{" "}
          <a
            href={`https://opensea.io/assets/${chainIdToName(chainId)}/${
              redemptionData.inputContractAddress
            }/${redemptionData.inputTokenId}`}
            target="_blank"
            rel="noreferrer noopener"
            className="underline underline-offset-2 tl-snr-link"
          >
            token
          </a>{" "}
          per redemption
        </Caption>
      </div>
      {address ? (
        <>
          <div className="flex flex-col gap-y-4 mt-2 tl-snr-user-data-container">
            <Paragraph className="font-bold tl-snr-section-title">
              Your Information
            </Paragraph>
            <Caption>
              Tokens Owned:{" "}
              <span className="font-bold tl-snr-data-span">
                {inputTokenBalance ? Number(inputTokenBalance) : 0}
              </span>
            </Caption>
            {redemptionState === "OPEN" && (
              <>
                <hr className="border-zinc-400" />
                <Caption>
                  Redemptions Possible:{" "}
                  <span className="font-bold tl-snr-data-span">
                    {redemptionLimit}
                  </span>
                </Caption>
              </>
            )}
          </div>
          {redemptionState === "OPEN" && (
            <>
              <div className="w-full flex tl-snr-counter-container">
                <Counter
                  count={numRedemptions}
                  onIncrement={() => setNumRedemptions((prev) => prev + 1)}
                  onDecrement={() => setNumRedemptions((prev) => prev - 1)}
                  min={1}
                  max={redemptionLimit}
                  onMax={() => setNumRedemptions(redemptionLimit)}
                />
              </div>
              <div className="flex flex-col gap-y-3 text-center mt-4 tl-snr-actions-container">
                <Button
                  onClick={redeem}
                  disabled={redemptionDisabled}
                  className="tl-snr-action-button"
                >
                  Redeem
                </Button>
                {redemptionDisabledText.length > 0 && (
                  <Caption className="text-destructive tl-snr-redemption-disabled-text">
                    {redemptionDisabledText}
                  </Caption>
                )}
              </div>
            </>
          )}
        </>
      ) : (
        <Button
          variant="outline"
          onClick={() => openCkModal(true)}
          className="tl-snr-connect-button"
        >
          Connect Wallet
        </Button>
      )}
      <TransactingDialog transacting={transacting} />
    </Wrapper>
  ) : null;
};

export const SendAndReceiveCurrency = ({
  chainId,
  contractAddress,
  refreshInterval,
}: {
  chainId: number;
  contractAddress: string;
  refreshInterval: number;
}) => {
  return (
    <Component lazyPlaceholderClassName="min-h-56">
      <SendAndReceiveCurrencyComponent
        chainId={chainId}
        contractAddress={contractAddress}
        refreshInterval={refreshInterval}
      />
    </Component>
  );
};
