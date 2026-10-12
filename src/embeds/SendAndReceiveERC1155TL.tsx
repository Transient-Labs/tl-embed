import { Address } from "@/lib/types";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import dayjs from "dayjs";
import { maxUint64, parseAbi, zeroAddress } from "viem";
import { useAccount, useConfig } from "wagmi";
import {
  readContract,
  readContracts,
  switchChain,
  waitForTransactionReceipt,
  writeContract,
} from "wagmi/actions";
import { Caption, Paragraph } from "@/components/ui/typography";
import { Button } from "@/components/ui/button";
import { useConnectModal } from "@/components/TLContext";
import { Component } from "@/components/Component";
import { useTxStatus } from "@/hooks/useTxStatus";
import { TxButtonLabel, TxStatusSlot } from "@/components/TxStatus";
import { triggerSNRERC1155TLRedemption } from "@/lib/events";
import { Wrapper } from "@/components/Wrapper";
import Counter from "@/components/Counter";
import { nftViewUrl } from "@/lib/utils";
import { CountdownTimer } from "@/components/Countdown";
import { useSharedRpcPolling } from "@/hooks/useSharedRpcPolling";
import { rpcQueryKeys } from "@/lib/rpcQueryKeys";

const SendAndReceiveERC1155TLComponent = ({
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
  const web3Config = useConfig();
  const { address, chainId: currentChainId } = useAccount();
  const openConnectModal = useConnectModal();
  const [numRedemptions, setNumRedemptions] = useState(1);
  const {
    status: txStatus,
    busy: transacting,
    start: startTx,
  } = useTxStatus();

  const redemptionQueryKey = rpcQueryKeys.redemption(
    "erc1155tl",
    chainId,
    contractAddress,
    inputContractAddress,
    inputTokenId,
  );
  const { data: redemptionData, refetch: refetchRedemptionData } = useQuery({
    queryKey: redemptionQueryKey,
    queryFn: async () => {
      const r = await readContracts(web3Config, {
        contracts: [
          {
            address: contractAddress as Address,
            abi: parseAbi([
              "function settings() view returns ((bool closed, address outputContractAddress, uint256 outputTokenId, address inputTokenSink, uint64 openAt, uint64 duration, uint64 maxRedemptions, uint64 numRedeemed))",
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

      if (r[0].error || r[1].error) {
        return null;
      }

      return {
        ...r[0].result,
        inputTokenAmount: r[1].result,
      };
    },
  });
  useSharedRpcPolling(redemptionQueryKey, refreshInterval);

  const { redemptionState, countdownTimestamp } = useMemo(() => {
    if (!redemptionData) {
      return { redemptionState: "NA" as const, countdownTimestamp: null };
    }
    const now = dayjs().unix();
    const openAt = Number(redemptionData.openAt);
    const duration = Number(redemptionData.duration);
    const maxRedemptions = Number(redemptionData.maxRedemptions);
    const numRedeemed = Number(redemptionData.numRedeemed);
    if (
      redemptionData.closed ||
      numRedeemed === maxRedemptions ||
      now > openAt + duration
    ) {
      return { redemptionState: "ENDED" as const, countdownTimestamp: null };
    }
    if (now < openAt) {
      return {
        redemptionState: "NOT OPEN" as const,
        countdownTimestamp: openAt - now > 30 * 24 * 3600 ? null : openAt,
      };
    }
    return {
      redemptionState: "OPEN" as const,
      countdownTimestamp:
        openAt + duration - now > 30 * 24 * 3600 ? null : openAt + duration,
    };
  }, [redemptionData]);

  const inputBalanceQueryKey = rpcQueryKeys.inputBalance(
    chainId,
    inputContractAddress,
    inputTokenId,
    address,
  );
  const { data: inputTokenBalance, refetch: refetchInputTokenBalance } =
    useQuery({
      queryKey: inputBalanceQueryKey,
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

        return balance;
      },
      enabled: !!address && !!redemptionData,
    });
  useSharedRpcPolling(
    inputBalanceQueryKey,
    refreshInterval,
    !!address && !!redemptionData,
  );

  const refetchAll = () => {
    refetchRedemptionData();
    refetchInputTokenBalance();
  };

  async function redeem() {
    if (!address) return;
    if (!redemptionData) return;

    const tx = startTx();
    try {
      if (currentChainId !== chainId) {
        await switchChain(web3Config, { chainId });
      }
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

      tx.pending();

      const { status } = await waitForTransactionReceipt(web3Config, {
        hash: txHash,
        chainId,
      });

      if (status === "reverted") {
        tx.error("Transaction reverted, please try again");
      } else {
        tx.success("Redeemed successfully!");
        triggerSNRERC1155TLRedemption({
          sender: address,
          chainId,
          contractAddress: contractAddress as Address,
          numRedemptions: numRedemptions,
        });
        refetchAll();
        setNumRedemptions(1);
      }
    } catch (e) {
      tx.error(e);
    }
  }

  const possibleRedemptions = useMemo(() => {
    if (!inputTokenBalance || !redemptionData) return 0;
    return Math.floor(
      Number(inputTokenBalance) / Number(redemptionData.inputTokenAmount),
    );
  }, [inputTokenBalance, redemptionData]);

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
              href={nftViewUrl({
                chainId,
                contractAddress: redemptionData.outputContractAddress,
                tokenId: redemptionData.outputTokenId,
              })}
              target="_blank"
              rel="noreferrer noopener"
              className="underline underline-offset-2 tl-snr-link"
            >
              <Caption className="font-bold tl-snr-data-span">
                Token sent back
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
              href={nftViewUrl({
                chainId,
                contractAddress: inputContractAddress,
                tokenId: inputTokenId,
              })}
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
                    className="relative tl-snr-action-button"
                  >
                    <TxButtonLabel status={txStatus}>Redeem</TxButtonLabel>
                  </Button>
                  <TxStatusSlot
                    status={txStatus}
                    fallback={
                      redemptionDisabledText.length > 0 && (
                        <Caption className="text-destructive tl-snr-redemption-disabled-text">
                          {redemptionDisabledText}
                        </Caption>
                      )
                    }
                  />
                </div>
              </>
            )}
          </>
        ) : (
          <Button
            variant="outline"
            onClick={() => openConnectModal()}
            className="tl-snr-connect-button"
          >
            Connect Wallet
          </Button>
        )}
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

export const SendAndReceiveERC1155TL = ({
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
      <SendAndReceiveERC1155TLComponent
        chainId={chainId}
        contractAddress={contractAddress}
        inputContractAddress={inputContractAddress}
        inputTokenId={inputTokenId}
        refreshInterval={refreshInterval}
      />
    </Component>
  );
};
