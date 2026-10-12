import { Address } from "@/lib/types";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { parseAbi, zeroAddress, zeroHash } from "viem";
import { useAccount, useConfig } from "wagmi";
import {
  readContract,
  readContracts,
  switchChain,
  waitForTransactionReceipt,
  writeContract,
} from "wagmi/actions";
import dayjs from "dayjs";
import { Caption, Paragraph } from "@/components/ui/typography";
import { CountdownTimer } from "@/components/Countdown";
import { Button } from "@/components/ui/button";
import { useConnectModal } from "@/components/TLContext";
import { Component } from "@/components/Component";
import { useTxStatus } from "@/hooks/useTxStatus";
import { TxButtonLabel, TxStatusSlot } from "@/components/TxStatus";
import {
  triggerSNRERC1155TLRaffleClaim,
  triggerSNRERC1155TLRaffleEntry,
} from "@/lib/events";
import { Wrapper } from "@/components/Wrapper";
import { nftViewUrl } from "@/lib/utils";
import { useSharedRpcPolling } from "@/hooks/useSharedRpcPolling";
import { rpcQueryKeys } from "@/lib/rpcQueryKeys";

const SendAndReceiveERC1155TLRaffleComponent = ({
  chainId,
  raffleContractAddress,
  refreshInterval,
}: {
  chainId: number;
  raffleContractAddress: string;
  refreshInterval: number;
}) => {
  const web3Config = useConfig();
  const { address, chainId: currentChainId } = useAccount();
  const openConnectModal = useConnectModal();
  const {
    status: txStatus,
    busy: transacting,
    start: startTx,
  } = useTxStatus();

  const raffleQueryKey = rpcQueryKeys.raffle.details(
    chainId,
    raffleContractAddress,
  );
  const { data: raffleData, refetch: refetchRaffleData } = useQuery({
    queryKey: raffleQueryKey,
    queryFn: async () => {
      const r = await readContracts(web3Config, {
        contracts: [
          {
            address: raffleContractAddress as Address,
            abi: parseAbi([
              "function settings() view returns ((bool canceled, address outputContractAddress, uint256 outputTokenId, address inputContractAddress, uint256 inputTokenId, uint64 inputTokenAmount, address inputTokenSink,uint64 openAt, uint64 duration, uint64 numWinners, uint64 numEntries))",
            ]),
            functionName: "settings",
            chainId,
          },
          {
            address: raffleContractAddress as Address,
            abi: parseAbi([
              "function randomnessConfig() view returns ((bytes32 seedHash, bytes32 seed, uint256 A, uint256 B))",
            ]),
            functionName: "randomnessConfig",
            chainId,
          },
        ],
      });

      if (r[0].error || r[1].error) {
        return undefined;
      }
      const raffle = {
        ...r[0].result,
        openAt: Number(r[0].result.openAt),
        duration: Number(r[0].result.duration),
        numWinners: Number(r[0].result.numWinners),
        numEntries: Number(r[0].result.numEntries),
      };

      const rc = r[1].result;

      return { raffle, rc };
    },
  });
  useSharedRpcPolling(raffleQueryKey, refreshInterval);

  const { raffleState, countdownTimestamp } = useMemo(() => {
    if (!raffleData) {
      return { raffleState: "NA" as const, countdownTimestamp: null };
    }
    const now = dayjs().unix();
    if (now < raffleData.raffle.openAt) {
      return {
        raffleState: "NOT OPEN" as const,
        countdownTimestamp: raffleData.raffle.openAt,
      };
    }
    if (now <= raffleData.raffle.openAt + raffleData.raffle.duration) {
      return {
        raffleState: "ENTRY PERIOD" as const,
        countdownTimestamp:
          raffleData.raffle.openAt + raffleData.raffle.duration,
      };
    }
    if (raffleData.raffle.canceled) {
      return { raffleState: "CANCELED" as const, countdownTimestamp: null };
    }
    if (raffleData.rc.seed !== zeroHash) {
      return { raffleState: "REVEALED" as const, countdownTimestamp: null };
    }
    return {
      raffleState: "WAITING ON REVEAL" as const,
      countdownTimestamp: null,
    };
  }, [raffleData]);

  const inputBalanceQueryKey = rpcQueryKeys.inputBalance(
    chainId,
    raffleData?.raffle.inputContractAddress,
    raffleData?.raffle.inputTokenId,
    address,
  );
  const { data: inputTokenBalance, refetch: refetchInputTokenBalance } =
    useQuery({
      queryKey: inputBalanceQueryKey,
      queryFn: async () => {
        if (!raffleData) return undefined;
        return readContract(web3Config, {
          address: raffleData.raffle.inputContractAddress,
          abi: parseAbi([
            "function balanceOf(address user, uint256 tokenId) view returns (uint256)",
          ]),
          functionName: "balanceOf",
          args: [address || zeroAddress, raffleData.raffle.inputTokenId],
          chainId,
        });
      },
      enabled: !!address && !!raffleData,
    });
  useSharedRpcPolling(
    inputBalanceQueryKey,
    refreshInterval,
    !!address && !!raffleData,
  );

  const userEntryQueryKey = rpcQueryKeys.raffle.userEntry(
    chainId,
    raffleContractAddress,
    address,
  );
  const { data: userEntry, refetch: refetchUserEntry } = useQuery({
    queryKey: userEntryQueryKey,
    queryFn: async () => {
      if (!address) return undefined;
      const r = await readContracts(web3Config, {
        contracts: [
          {
            address: raffleContractAddress as Address,
            abi: parseAbi([
              "function getEntry(address user) view returns ((uint64 index, bool entered, bool claimed))",
            ]),
            functionName: "getEntry",
            args: [address || zeroAddress],
            chainId,
          },
          {
            address: raffleContractAddress as Address,
            abi: parseAbi([
              "function isWinner(address user) view returns (bool)",
            ]),
            functionName: "isWinner",
            args: [address || zeroAddress],
            chainId,
          },
        ],
      });

      if (r[0].error || r[1].error) {
        return undefined;
      }

      return { ...r[0].result, isWinner: r[1].result };
    },
    enabled: !!address,
  });
  useSharedRpcPolling(userEntryQueryKey, refreshInterval, !!address);

  const refetchAll = () => {
    refetchRaffleData();
    refetchInputTokenBalance();
    refetchUserEntry();
  };

  async function enter() {
    if (!address) return;
    if (!raffleData) return;

    const tx = startTx("enter");
    try {
      if (currentChainId !== chainId) {
        await switchChain(web3Config, { chainId });
      }
      const txHash = await writeContract(web3Config, {
        address: raffleData.raffle.inputContractAddress as Address,
        abi: parseAbi([
          "function safeTransferFrom(address from, address to, uint256 tokenId, uint256 amount, bytes data)",
        ]),
        functionName: "safeTransferFrom",
        args: [
          address,
          raffleContractAddress as Address,
          raffleData.raffle.inputTokenId,
          raffleData.raffle.inputTokenAmount,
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
        tx.success("You have entered the raffle!");
        triggerSNRERC1155TLRaffleEntry({
          sender: address,
          chainId,
          raffleContractAddress: raffleContractAddress as Address,
        });
        refetchAll();
      }
    } catch (e) {
      tx.error(e);
    }
  }

  async function claim() {
    if (!address) return;
    if (!raffleData) return;
    if (!userEntry) return;

    const tx = startTx("claim");
    try {
      if (currentChainId !== chainId) {
        await switchChain(web3Config, { chainId });
      }
      const txHash = await writeContract(web3Config, {
        address: raffleContractAddress as Address,
        abi: parseAbi(["function claim(address recipient)"]),
        functionName: "claim",
        args: [address],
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
        tx.success("Result claimed!");
        triggerSNRERC1155TLRaffleClaim({
          sender: address,
          chainId,
          raffleContractAddress: raffleContractAddress as Address,
          isWinner: userEntry.isWinner,
        });
        refetchAll();
      }
    } catch (e) {
      tx.error(e);
    }
  }

  const raffleEntryDisabled = useMemo(() => {
    return (
      raffleState === "NOT OPEN" ||
      transacting ||
      !inputTokenBalance ||
      !raffleData ||
      Number(inputTokenBalance) < Number(raffleData.raffle.inputTokenAmount) ||
      !userEntry ||
      userEntry.entered
    );
  }, [raffleState, transacting, inputTokenBalance, raffleData, userEntry]);

  const raffleClaimDisabled = useMemo(() => {
    return (
      raffleState === "WAITING ON REVEAL" ||
      transacting ||
      !userEntry ||
      !userEntry.entered ||
      userEntry.claimed
    );
  }, [raffleState, transacting, userEntry]);

  return raffleState !== "NA" && raffleData ? (
    <>
      <Wrapper className="tl-snr-root">
        <div className="flex flex-col gap-y-4 tl-snr-redemption-data-container">
          <div className="w-full flex justify-between items-center tl-snr-section-title-wrapper">
            <Paragraph className="font-bold tl-snr-section-title">
              Raffle Info
            </Paragraph>
            <a
              href={nftViewUrl({
                chainId,
                contractAddress: raffleData.raffle.outputContractAddress,
                tokenId: raffleData.raffle.outputTokenId,
              })}
              target="_blank"
              rel="noreferrer noopener"
              className="underline underline-offset-2 tl-snr-link"
            >
              <Caption className="font-bold tl-snr-data-span">
                Token sent to winners
              </Caption>
            </a>
          </div>
          <Caption>
            Stage:{" "}
            <span className="font-bold tl-snr-data-span">{raffleState}</span>
          </Caption>
          <Caption>
            Number of Winners:{" "}
            <span className="font-bold tl-snr-data-span">
              {raffleData.raffle.numWinners}
            </span>
          </Caption>
          <Caption>
            Number of Entries:{" "}
            <span className="font-bold tl-snr-data-span">
              {raffleData.raffle.numEntries}
            </span>
          </Caption>
          <Caption>
            {raffleData.raffle.inputTokenAmount.toString()}{" "}
            <a
              href={nftViewUrl({
                chainId,
                contractAddress: raffleData.raffle.inputContractAddress,
                tokenId: raffleData.raffle.inputTokenId,
              })}
              target="_blank"
              rel="noreferrer noopener"
              className="underline underline-offset-2 tl-snr-link"
            >
              token(s)
            </a>{" "}
            required for entry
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
              <Caption>
                Your Status:{" "}
                <span className="font-bold tl-snr-data-span">
                  {raffleState === "REVEALED"
                    ? userEntry?.entered && userEntry?.isWinner
                      ? "WINNER"
                      : "NON WINNER"
                    : userEntry?.entered
                    ? "ENTERED"
                    : "NOT ENTERED"}
                </span>
              </Caption>
            </div>
            <div className="flex flex-col gap-y-3 text-center mt-4 tl-snr-actions-container">
              {["NOT OPEN", "ENTRY PERIOD"].includes(raffleState) && (
                <Button
                  onClick={enter}
                  disabled={raffleEntryDisabled}
                  className="relative tl-snr-action-button"
                >
                  <TxButtonLabel status={txStatus} action="enter">
                    Enter Raffle
                  </TxButtonLabel>
                </Button>
              )}
              {["WAITING ON REVEAL", "REVEALED", "CANCELED"].includes(
                raffleState
              ) && (
                <Button
                  onClick={claim}
                  disabled={raffleClaimDisabled}
                  className="relative tl-snr-action-button"
                >
                  <TxButtonLabel status={txStatus} action="claim">
                    Claim Result
                  </TxButtonLabel>
                </Button>
              )}
              <TxStatusSlot
                status={txStatus}
                fallback={
                  <>
                    {raffleState === "NOT OPEN" && (
                      <Caption className="text-destructive tl-snr-redemption-disabled-text">
                        Raffle entry not open
                      </Caption>
                    )}
                    {raffleState === "WAITING ON REVEAL" && (
                      <Caption className="text-destructive tl-snr-redemption-disabled-text">
                        Cannot claim until the seed has been revealed
                      </Caption>
                    )}
                    {raffleState === "ENTRY PERIOD" &&
                      !inputTokenBalance &&
                      Number(inputTokenBalance) <
                        Number(raffleData.raffle.inputTokenAmount) && (
                        <Caption className="text-destructive tl-snr-redemption-disabled-text">
                          You do not own enough{" "}
                          <a
                            href={nftViewUrl({
                              chainId,
                              contractAddress:
                                raffleData.raffle.inputContractAddress,
                              tokenId: raffleData.raffle.inputTokenId,
                            })}
                            target="_blank"
                            rel="noreferrer noopener"
                            className="underline underline-offset-2 tl-snr-link"
                          >
                            tokens
                          </a>{" "}
                          to enter the raffle
                        </Caption>
                      )}
                    {raffleState === "ENTRY PERIOD" &&
                      userEntry &&
                      userEntry.entered && (
                        <Caption className="text-destructive tl-snr-redemption-disabled-text">
                          You have already entered the raffle
                        </Caption>
                      )}
                    {(raffleState === "REVEALED" || raffleState === "CANCELED") &&
                      userEntry &&
                      !userEntry.entered && (
                        <Caption className="text-destructive tl-snr-redemption-disabled-text">
                          You did not enter this raffle
                        </Caption>
                      )}
                    {(raffleState === "REVEALED" || raffleState === "CANCELED") &&
                      userEntry &&
                      userEntry.claimed && (
                        <Caption className="text-destructive tl-snr-redemption-disabled-text">
                          You have already claimed your result
                        </Caption>
                      )}
                  </>
                }
              />
            </div>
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
      {["NOT OPEN", "ENTRY PERIOD"].includes(raffleState) &&
        countdownTimestamp && (
          <CountdownTimer
            label={`Raffle entry ${
              raffleState === "NOT OPEN" ? "opens" : "ends"
            }`}
            endTime={countdownTimestamp}
          />
        )}
    </>
  ) : null;
};

export const SendAndReceiveERC1155TLRaffle = ({
  chainId,
  raffleContractAddress,
  refreshInterval,
}: {
  chainId: number;
  raffleContractAddress: string;
  refreshInterval: number;
}) => {
  return (
    <Component lazyPlaceholderClassName="min-h-56">
      <SendAndReceiveERC1155TLRaffleComponent
        chainId={chainId}
        raffleContractAddress={raffleContractAddress}
        refreshInterval={refreshInterval}
      />
    </Component>
  );
};
