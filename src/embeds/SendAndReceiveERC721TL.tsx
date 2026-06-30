import { web3Config } from "@/components/Web3Provider";
import { Address } from "@/lib/types";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import dayjs from "dayjs";
import { maxUint64, parseAbi, zeroAddress } from "viem";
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
import { ERC721_TRANSFER, knownPhrases } from "@/lib/constants";
import { triggerSNRERC721TLRedemption } from "@/lib/events";
import { Wrapper } from "@/components/Wrapper";
import { TransactingDialog } from "@/components/TransactingDialog";
import Counter from "@/components/Counter";
import { chainIdToName, uriToUrl } from "@/lib/utils";
import { CountdownTimer } from "@/components/Countdown";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SquareArrowUpRightIcon } from "lucide-react";

const SendAndReceiveERC721TLComponent = ({
  chainId,
  contractAddress,
  inputContractAddress,
  inputTokenId,
  refreshInterval,
}: {
  chainId: number;
  contractAddress: string;
  inputContractAddress: string;
  inputTokenId: number;
  refreshInterval: number;
}) => {
  const maxRedemptionsPerTransaction = 50;
  const { address, chainId: currentChainId } = useAccount();
  const { setOpen: openCkModal } = useModal();
  const [redemptionState, setRedemptionState] = useState<
    "NA" | "NOT OPEN" | "OPEN" | "ENDED"
  >("NA");
  const [countdownTimestamp, setCountdownTimestamp] = useState<number | null>(
    null,
  );
  const [possibleRedemptions, setPossibleRedemptions] = useState(0);
  const [numRedemptions, setNumRedemptions] = useState(1);
  const [transacting, setTransacting] = useState(false);
  const [successDialogOpen, setSuccessDialogOpen] = useState(false);
  const [mintedTokens, setMintedTokens] = useState<
    { tokenId: number; title: string; imageUri: string }[]
  >([]);

  const { data: redemptionData, refetch: refetchRedemptionData } = useQuery({
    queryKey: [chainId, contractAddress, "snr-erc721tl"],
    queryFn: async () => {
      const r = await readContracts(web3Config, {
        contracts: [
          {
            address: contractAddress as Address,
            abi: parseAbi([
              "function settings() view returns ((bool closed, address outputContractAddress, address inputTokenSink, uint64 openAt, uint64 duration, uint64 maxRedemptions, uint64 numRedeemed, uint64 nextUriIndex, string baseUri))",
            ]),
            functionName: "settings",
            chainId,
          },
          {
            address: contractAddress as Address,
            abi: parseAbi([
              "function getInputAmount(address inputContractAddress, uint256 inputTokenId) view returns (uint256)",
            ]),
            functionName: "getInputAmount",
            args: [inputContractAddress as Address, BigInt(inputTokenId)],
            chainId,
          },
        ],
      });

      // set states
      if (r[0].error || r[1].error) {
        setRedemptionState("NA");
        return null;
      }

      const now = dayjs().unix();
      const openAt = Number(r[0].result.openAt);
      const duration = Number(r[0].result.duration);
      const maxRedemptions = Number(r[0].result.maxRedemptions);
      const numRedeemed = Number(r[0].result.numRedeemed);
      const closed = Number(r[0].result.closed);
      if (closed || numRedeemed === maxRedemptions || now > openAt + duration) {
        setRedemptionState("ENDED");
        setCountdownTimestamp(null);
      } else if (now < openAt) {
        setRedemptionState("NOT OPEN");
        setCountdownTimestamp(openAt - now > 30 * 24 * 3600 ? null : openAt);
      } else {
        setRedemptionState("OPEN");
        setCountdownTimestamp(
          openAt + duration - now > 30 * 24 * 3600 ? null : openAt + duration,
        );
      }

      return {
        ...r[0].result,
        inputTokenAmount: r[1].result,
      };
    },
    refetchInterval: refreshInterval < 1000 ? 1000 : refreshInterval,
    refetchOnWindowFocus: true,
  });

  const { data: inputTokenBalance, refetch: refetchInputTokenBalance } =
    useQuery({
      queryKey: [
        inputContractAddress,
        inputTokenId,
        chainId,
        contractAddress,
        address,
        "input-token-balance",
      ],
      queryFn: async () => {
        if (!redemptionData) return undefined;
        const balance = await readContract(web3Config, {
          address: inputContractAddress as Address,
          abi: parseAbi([
            "function balanceOf(address user, uint256 tokenId) view returns (uint256)",
          ]),
          functionName: "balanceOf",
          args: [address || zeroAddress, BigInt(inputTokenId)],
          chainId,
        });

        const possibleNumRedemptions = Math.floor(
          Number(balance) / Number(redemptionData.inputTokenAmount),
        );

        setPossibleRedemptions(possibleNumRedemptions);

        return balance;
      },
      refetchInterval: refreshInterval < 1000 ? 1000 : refreshInterval,
      enabled: !!address && !!redemptionData,
    });

  const refetchAll = () => {
    refetchRedemptionData();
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
        address: inputContractAddress as Address,
        abi: parseAbi([
          "function safeBatchTransferFrom(address from, address to, uint256[] tokenIds, uint256[] amounts, bytes data)",
        ]),
        functionName: "safeBatchTransferFrom",
        args: [
          address,
          contractAddress as Address,
          Array(numRedemptions).fill(inputTokenId),
          Array(numRedemptions).fill(redemptionData.inputTokenAmount),
          "0x",
        ],
        chainId,
      });

      const { status, logs } = await waitForTransactionReceipt(web3Config, {
        hash: txHash,
        chainId,
      });

      if (status === "reverted") {
        toast.error("Transaction reverted, please try again");
        setTimeout(() => setTransacting(false), 500);
        return;
      }

      // Success
      toast.success("Transaction succeeded!");
      triggerSNRERC721TLRedemption({
        sender: address,
        chainId,
        contractAddress: contractAddress as Address,
        numRedemptions: numRedemptions,
        logs,
      });
      refetchAll();
      setNumRedemptions(1);

      // close transaction modal and open success modal
      setTransacting(false);
      setSuccessDialogOpen(true);

      // parse logs and show success modal
      const tokenIds = logs
        .filter(
          (log) =>
            log.topics[0] === ERC721_TRANSFER &&
            log.address.toLowerCase() ===
              redemptionData.outputContractAddress.toLowerCase(),
        )
        .map((log) => parseInt(log.topics[3]!, 16))
        .sort();

      const tokenData: { tokenId: number; title: string; imageUri: string }[] =
        [];
      for (let i = 0; i < tokenIds.length; i++) {
        const uri = await readContract(web3Config, {
          address: redemptionData.outputContractAddress as Address,
          abi: parseAbi([
            "function tokenURI(uint256 tokenId) external view returns (string memory)",
          ]),
          functionName: "tokenURI",
          args: [BigInt(tokenIds[i])],
          chainId,
        });

        const r = await fetch(uriToUrl(uri));

        if (!r.ok) {
          toast.warning("Something went wrong when fetching token data");
          continue;
        }

        const data = await r.json();

        tokenData.push({
          tokenId: tokenIds[i],
          title: data.name,
          imageUri: data.image,
        });
      }
      setMintedTokens([...tokenData]);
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
      maxRedemptionsPerTransaction,
    );
  }, [redemptionData, possibleRedemptions, maxRedemptionsPerTransaction]);

  const redemptionDisabled = useMemo(() => {
    return possibleRedemptions === 0 || !redemptionData || transacting;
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
    <>
      <Wrapper className="tl-snr-root">
        <div className="flex flex-col gap-y-4 tl-snr-redemption-data-container">
          <div className="w-full flex justify-between items-center tl-snr-section-title-wrapper">
            <Paragraph className="font-bold tl-snr-section-title">
              Redemption Info
            </Paragraph>
            <a
              href={`https://opensea.io/assets/${chainIdToName(chainId)}/${
                redemptionData.outputContractAddress
              }`}
              target="_blank"
              rel="noreferrer noopener"
              className="underline underline-offset-2 tl-snr-link"
            >
              <Caption className="font-bold tl-snr-data-span">
                Collection
              </Caption>
            </a>
          </div>
          <Caption>
            Stage:{" "}
            <span className="font-bold tl-snr-data-span">
              {redemptionState}
            </span>
          </Caption>
          <Caption>
            Number Redeemed:{" "}
            <span className="font-bold tl-snr-data-span">
              {redemptionData.numRedeemed.toString()}
              {" / "}
              {redemptionData.maxRedemptions === maxUint64
                ? "∞"
                : redemptionData.maxRedemptions.toString()}
            </span>
          </Caption>
          <Caption>
            {redemptionData.inputTokenAmount.toString()}{" "}
            <a
              href={`https://opensea.io/assets/${chainIdToName(
                chainId,
              )}/${inputContractAddress}/${inputTokenId}`}
              target="_blank"
              rel="noreferrer noopener"
              className="underline underline-offset-2 tl-snr-link"
            >
              token(s)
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
        {/* Success dialog */}
        <Dialog open={successDialogOpen} onOpenChange={setSuccessDialogOpen}>
          <DialogContent className="max-h-[calc(100vh-2rem)] overflow-auto tl-snr-success-dialog-root">
            <DialogHeader>
              <DialogTitle>Your Redeemed Tokens</DialogTitle>
            </DialogHeader>
            <div className="flex flex-wrap gap-4 justify-center tl-snr-success-dialog">
              {mintedTokens.length > 0 ? (
                mintedTokens
                  .sort((a, b) => a.tokenId - b.tokenId)
                  .map((token) => (
                    <div
                      className={`flex flex-col gap-y-1 ${
                        mintedTokens.length === 1 ? "w-full" : "w-48"
                      } tl-snr-success-token-root`}
                    >
                      <div className="aspect-square w-full flex justify-center rounded-md overflow-hidden items-center border-(length:--border-width) border-input tl-snr-success-token-image">
                        <img
                          src={uriToUrl(token.imageUri)}
                          alt={token.title}
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div className="mt-1 flex justify-between items-center tl-snr-success-token-text">
                        <Caption className="tl-snr-success-token-title">
                          {token.title}
                        </Caption>
                        <a
                          href={`https://opensea.io/item/${chainIdToName(
                            chainId,
                          )}/${redemptionData.outputContractAddress}/${
                            token.tokenId
                          }`}
                          target="_blank"
                        >
                          <Caption className="hover:underline underline-offset-2 flex gap-x-1 items-center tl-snr-success-view-on-opensea-text">
                            View
                            <SquareArrowUpRightIcon className="size-3" />
                          </Caption>
                        </a>
                      </div>
                    </div>
                  ))
              ) : (
                <Paragraph className="animate-pulse tl-snr-success-loading-text">
                  Fetching token data...
                </Paragraph>
              )}
            </div>
          </DialogContent>
        </Dialog>
      </Wrapper>
      {["NOT OPEN", "OPEN"].includes(redemptionState) && countdownTimestamp && (
        <CountdownTimer
          label={`Redemption ${
            redemptionState === "NOT OPEN" ? "opens" : "ends"
          }`}
          endTime={countdownTimestamp}
        />
      )}
    </>
  ) : null;
};

export const SendAndReceiveERC721TL = ({
  chainId,
  contractAddress,
  inputContractAddress,
  inputTokenId,
  refreshInterval,
}: {
  chainId: number;
  contractAddress: string;
  inputContractAddress: string;
  inputTokenId: number;
  refreshInterval: number;
}) => {
  return (
    <Component lazyPlaceholderClassName="min-h-56">
      <SendAndReceiveERC721TLComponent
        chainId={chainId}
        contractAddress={contractAddress}
        inputContractAddress={inputContractAddress}
        inputTokenId={inputTokenId}
        refreshInterval={refreshInterval}
      />
    </Component>
  );
};
