import { Component } from "@/components/Component";
import { CountdownTimer } from "@/components/Countdown";
import { Button } from "@/components/ui/button";
import { Caption, Paragraph } from "@/components/ui/typography";
import {
  getAllowlistInfo,
  getAllowlistMerkleTree,
} from "@/lib/allowlistHelpers";
import { AllowlistInfo, Stack, StackPhase } from "@/lib/types";
import {
  abbreviateAddress,
  marketplaceName,
  mintPageViewUrl,
  mintPhaseToText,
  nftViewUrl,
  txToast,
  uriToUrl,
} from "@/lib/utils";
import { StandardMerkleTree } from "@openzeppelin/merkle-tree";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Address,
  encodeFunctionData,
  Hex,
  parseAbi,
  TransactionReceipt,
  zeroAddress,
} from "viem";
import { useAccount, useConfig } from "wagmi";
import {
  readContract,
  readContracts,
  switchChain,
  waitForTransactionReceipt,
  writeContract,
} from "wagmi/actions";
import { PulseDot } from "@/components/PulseDot";
import Counter from "@/components/Counter";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SquareArrowUpRightIcon } from "lucide-react";
import { ERC721_TRANSFER } from "@/lib/constants";
import { triggerMint721Event } from "@/lib/events";
import { useConnectModal } from "@/components/TLContext";
import { Wrapper } from "@/components/Wrapper";
import { useSharedRpcPolling } from "@/hooks/useSharedRpcPolling";
import { rpcQueryKeys } from "@/lib/rpcQueryKeys";
import { useCrossChainPayment } from "@/hooks/useCrossChainPayment";
import { MintPriceBlock } from "@/components/mint/MintPriceBlock";
import { PayOnSelect } from "@/components/mint/PayOnSelect";
import { PendingPaymentNotice } from "@/components/mint/PendingPaymentNotice";
import { GiftRecipient } from "@/components/mint/GiftRecipient";

const PURCHASE_ABI = parseAbi([
  "function purchase(address nftAddress, address recipient, uint256 numberToMint, uint256 presaleNumberCanMint, bytes32[] calldata proof) external payable",
]);

type MintedToken = {
  tokenId: number;
  title?: string;
  imageUri?: string;
};

const MintPage721Component = ({
  chainId,
  contractAddress,
  mintContractAddress,
  allowlistUrl,
  slug,
  refreshInterval,
  viewOnTransient,
}: {
  chainId: number;
  contractAddress: string;
  mintContractAddress: string;
  allowlistUrl: string;
  slug: string;
  refreshInterval: number;
  viewOnTransient: boolean;
}) => {
  const web3Config = useConfig();
  const { address, chainId: currentChainId } = useAccount();
  const openConnectModal = useConnectModal();
  const [numToMint, setNumToMint] = useState(1);
  const [numMinted, setNumMinted] = useState(BigInt(0));
  const [transacting, setTransacting] = useState(false);
  const [successDialogOpen, setSuccessDialogOpen] = useState(false);
  const [mintedTokens, setMintedTokens] = useState<MintedToken[]>([]);
  const mintRunId = useRef(0);
  const [allowlistInfo, setAllowlistInfo] = useState<AllowlistInfo | null>(
    null,
  );
  const [merkleTree, setMerkleTree] = useState<StandardMerkleTree<
    string[]
  > | null>(null);
  const [recipientOverride, setRecipientOverride] = useState<Address | null>(
    null,
  );
  const [giftRecipientInvalid, setGiftRecipientInvalid] = useState(false);
  const recipient = useMemo(() => {
    return recipientOverride || address;
  }, [recipientOverride, address]);

  // Fetch stack data
  const stackQueryKey = rpcQueryKeys.mint.stack721(
    chainId,
    contractAddress,
    mintContractAddress,
  );
  const { data: stack, refetch: refetchStack } = useQuery({
    queryKey: stackQueryKey,
    queryFn: async () => {
      const abi = parseAbi([
        "function getDrop(address nftAddress) view returns ((uint8 dropType, address payoutReceiver, uint256 initialSupply, uint256 supply, uint256 allowance, address currencyAddress, uint256 startTime, uint256 presaleDuration, uint256 presaleCost, bytes32 presaleMerkleRoot, uint256 publicDuration, uint256 publicCost, int256 decayRate, string baseUri))",
        "function getDropPhase(address nftAddress) external view returns (uint8 dropPhase)",
        "function protocolFee() external view returns (uint256)",
      ]);
      const data = await readContracts(web3Config, {
        contracts: [
          {
            address: mintContractAddress as Address,
            abi,
            functionName: "getDrop",
            args: [contractAddress as Address],
            chainId,
          },
          {
            address: mintContractAddress as Address,
            abi,
            functionName: "getDropPhase",
            args: [contractAddress as Address],
            chainId,
          },
          {
            address: mintContractAddress as Address,
            abi,
            functionName: "protocolFee",
            chainId,
          },
        ],
      });

      // Check status, not truthiness: NOT_CONFIGURED phase and a zero protocol fee are both 0
      if (
        data[0].status === "success" &&
        data[1].status === "success" &&
        data[2].status === "success"
      ) {
        return {
          data: {
            ...data[0].result,
            startTime: Number(data[0].result.startTime),
            presaleDuration: Number(data[0].result.presaleDuration),
            publicDuration: Number(data[0].result.publicDuration),
          } as Stack,
          phase: data[1].result as StackPhase,
          protocolFee: data[2].result,
        };
      } else {
        return null;
      }
    },
  });
  useSharedRpcPolling(stackQueryKey, refreshInterval);

  // On mount, get merkle tree
  useEffect(() => {
    if (allowlistUrl) {
      getAllowlistMerkleTree(allowlistUrl).then((data) => setMerkleTree(data));
    } else {
      setMerkleTree(null);
    }
  }, []);

  async function getNumberMinted(recipientAddress: Address) {
    const data = await readContract(web3Config, {
      address: mintContractAddress as Address,
      abi: parseAbi([
        "function getNumberMinted(address nftAddress, address recipient) external view returns (uint256)",
      ]),
      functionName: "getNumberMinted",
      args: [contractAddress as Address, recipientAddress],
      chainId,
    });

    setNumMinted(data);
  }

  // Fetch a single token's metadata with backoff retry (3 attempts total)
  async function fetchTokenMetadata(tokenId: number): Promise<MintedToken> {
    const delays = [5000, 10_000]; // backoff before retries
    for (let attempt = 0; attempt <= delays.length; attempt++) {
      try {
        const uri = await readContract(web3Config, {
          address: contractAddress as Address,
          abi: parseAbi([
            "function tokenURI(uint256 tokenId) external view returns (string memory)",
          ]),
          functionName: "tokenURI",
          args: [BigInt(tokenId)],
          chainId,
        });

        const r = await fetch(uriToUrl(uri));

        if (r.ok) {
          const data: any = await r.json();
          const imageUri = typeof data.image === "string" ? data.image : "";
          if (imageUri) {
            return {
              tokenId,
              title:
                typeof data.name === "string" ? data.name : `Token #${tokenId}`,
              imageUri,
            };
          }
        }
      } catch {
        // fall through to retry / final placeholder
      }

      if (attempt < delays.length) {
        await new Promise((res) => setTimeout(res, delays[attempt]));
      }
    }

    return { tokenId }; // failed -> "Loading…" placeholder in the UI
  }

  // Get number minted
  useEffect(() => {
    if (recipient) {
      getNumberMinted(recipient);
    } else {
      setNumMinted(BigInt(0));
    }
  }, [recipient]);

  // Get allowlist info
  useEffect(() => {
    if (merkleTree && recipient) {
      setAllowlistInfo({
        ...getAllowlistInfo(merkleTree, recipient),
      });
    } else {
      setAllowlistInfo(null);
    }
  }, [recipient, merkleTree]);

  // Get number can mint
  const numCanMint = useMemo(() => {
    if (stack) {
      if (
        stack.phase === StackPhase.PRESALE &&
        allowlistInfo &&
        allowlistInfo.onAllowlist
      ) {
        const allowance = Math.max(
          Number(allowlistInfo.numCanMint - numMinted),
          0,
        );
        return BigInt(allowance) > stack.data.supply
          ? Number(stack.data.supply)
          : allowance;
      } else if (stack.phase === StackPhase.PUBLIC_SALE) {
        const allowance = Math.max(
          Number(stack.data.allowance - BigInt(numMinted)),
          0,
        );
        return BigInt(allowance) > stack.data.supply
          ? Number(stack.data.supply)
          : allowance;
      } else {
        return 0;
      }
    } else {
      return 0;
    }
  }, [numMinted, allowlistInfo, stack]);

  // Current price
  const price = useMemo(() => {
    if (stack) {
      if (stack.phase === StackPhase.UPCOMING) {
        return stack.data.presaleDuration > 0
          ? stack.data.presaleCost
          : stack.data.publicCost;
      } else if (stack.phase === StackPhase.PRESALE) {
        return stack.data.presaleCost;
      } else if (stack.phase === StackPhase.PUBLIC_SALE) {
        return stack.data.publicCost;
      } else if (stack.phase === StackPhase.ENDED) {
        return stack.data.publicDuration > 0
          ? stack.data.publicCost
          : stack.data.presaleCost;
      } else {
        return BigInt(0);
      }
    } else {
      return BigInt(0);
    }
  }, [stack]);

  // Countdown timer
  const countdownTimestamp = useMemo(() => {
    const nowPlusthirtyDays = Date.now() / 1000 + 30 * 24 * 3600;

    if (!stack) return null;

    if (stack.phase === StackPhase.UPCOMING) {
      return stack.data.startTime;
    }

    if (stack.phase === StackPhase.PRESALE) {
      const endTime = stack.data.startTime + stack.data.presaleDuration;
      return endTime < nowPlusthirtyDays ? endTime : null;
    }

    if (stack.phase === StackPhase.PUBLIC_SALE) {
      const endTime =
        stack.data.startTime +
        stack.data.presaleDuration +
        stack.data.publicDuration;
      return endTime < nowPlusthirtyDays ? endTime : null;
    }

    if (stack.phase === StackPhase.ENDED) {
      return null;
    }
  }, [stack]);

  // Mint button disabled
  const mintButtonMessage = useMemo(() => {
    if (giftRecipientInvalid) return "Enter a valid recipient address";
    if (stack) {
      if (recipient) {
        if (stack.phase === StackPhase.UPCOMING) {
          return "Mint is not open yet";
        }

        if (stack.phase === StackPhase.PRESALE && !allowlistInfo?.onAllowlist) {
          return `${abbreviateAddress(recipient)} is not on the allowlist`;
        }

        if (numCanMint === 0) {
          return `${abbreviateAddress(recipient)} cannot mint anymore tokens`;
        }

        return "";
      } else {
        return "";
      }
    } else {
      return "";
    }
  }, [numCanMint, recipient, allowlistInfo, stack, giftRecipientInvalid]);

  // Total value sent with the purchase
  const mintValue = useMemo(() => {
    if (!stack) return BigInt(0);
    return BigInt(numToMint) * (price + stack.protocolFee);
  }, [numToMint, price, stack]);

  // Purchase args, null when the mint can't be submitted
  const purchaseArgs = useMemo(() => {
    if (!stack || !recipient || mintButtonMessage) return null;
    if (stack.phase === StackPhase.PRESALE && !allowlistInfo) return null;

    return [
      contractAddress as Address,
      recipient,
      BigInt(numToMint),
      stack.phase === StackPhase.PRESALE
        ? allowlistInfo!.numCanMint
        : BigInt(0),
      (stack.phase === StackPhase.PRESALE ? allowlistInfo!.proof : []) as Hex[],
    ] as const;
  }, [
    stack,
    recipient,
    mintButtonMessage,
    allowlistInfo,
    contractAddress,
    numToMint,
  ]);

  const purchaseCalldata = useMemo(() => {
    if (!purchaseArgs) return null;
    return encodeFunctionData({
      abi: PURCHASE_ABI,
      functionName: "purchase",
      args: purchaseArgs,
    });
  }, [purchaseArgs]);

  // Cross-chain payment (paid ETH drops only)
  const crossChainEnabled =
    !!stack &&
    stack.data.currencyAddress === zeroAddress &&
    mintValue > BigInt(0) &&
    [StackPhase.UPCOMING, StackPhase.PRESALE, StackPhase.PUBLIC_SALE].includes(
      stack.phase,
    );
  const {
    payChains,
    balances,
    loadBalances,
    payChainId,
    setPayChainId,
    isCrossChain,
    quote,
    quoteLoading,
    quoteError,
    totalCost,
    ethUsd,
    pendingRequestUrl,
    executeCrossChain,
  } = useCrossChainPayment({
    destinationChainId: chainId,
    enabled: crossChainEnabled,
    mintContractAddress,
    calldata: purchaseCalldata,
    value: mintValue,
    onPendingSettled: ({ outcome, sender, receipt }) => {
      if (outcome === "success") {
        toast.success("Your mint completed!");
        triggerMint721Event({
          sender,
          chainId,
          contractAddress: contractAddress as Address,
          logs: receipt?.logs ?? [],
        });
        refetchStack();
      } else if (outcome === "refund") {
        toast.info("Your mint failed and your ETH was refunded");
      } else {
        toast.error(
          "Your mint failed and could not be refunded automatically, please contact support",
        );
      }
    },
  });

  // Mint
  async function mint() {
    if (!address) return;
    if (!recipient) return;
    if (!stack) return;
    if (!purchaseArgs) return;
    if (pendingRequestUrl) return;

    if (!isCrossChain && currentChainId !== chainId) {
      try {
        await switchChain(web3Config, { chainId });
      } catch {
        toast.error("Something when wrong when trying to switch chains");
      }
    }

    const tx = txToast();
    try {
      setTransacting(true);

      // null when a cross-chain mint succeeded but its receipt couldn't be fetched
      let receipt: TransactionReceipt | null;
      if (isCrossChain) {
        receipt = await executeCrossChain(tx.pending);
      } else {
        const txHash = await writeContract(web3Config, {
          address: mintContractAddress as Address,
          abi: PURCHASE_ABI,
          functionName: "purchase",
          value: mintValue,
          args: purchaseArgs,
          chainId,
        });

        tx.pending();

        receipt = await waitForTransactionReceipt(web3Config, {
          hash: txHash,
          chainId,
        });
      }

      // Cross-chain mint succeeded but its receipt couldn't be fetched, so there are
      // no logs to find the minted token ids
      if (!receipt) {
        tx.success("Transaction successful!");
        setNumToMint(1);
        triggerMint721Event({
          sender: address,
          chainId,
          contractAddress: contractAddress as Address,
          logs: [],
        });
        refetchStack();
        setTransacting(false);
        return;
      }

      const { status, logs } = receipt;

      if (status === "reverted") {
        tx.error("Transaction reverted, please try again");
        setTransacting(false);
        return;
      }

      // Success
      tx.success("Transaction successful!");
      setNumToMint(1);
      triggerMint721Event({
        sender: address,
        chainId,
        contractAddress: contractAddress as Address,
        logs,
      });
      refetchStack();

      // New run: invalidate any in-flight metadata fetches from a prior mint
      const runId = ++mintRunId.current;

      // parse logs for the newly minted token ids
      const tokenIds = logs
        .filter(
          (log) =>
            log.topics[0] === ERC721_TRANSFER &&
            log.address.toLowerCase() === contractAddress.toLowerCase(),
        )
        .map((log) => parseInt(log.topics[3]!, 16))
        .sort((a, b) => a - b);

      // Seed placeholder cards BEFORE opening the dialog so stale tokens from a
      // previous mint don't flash.
      setMintedTokens(tokenIds.map((tokenId) => ({ tokenId })));
      setTransacting(false);
      setSuccessDialogOpen(true);

      // Resolve metadata in parallel; update each card as it lands.
      tokenIds.forEach((tokenId) => {
        fetchTokenMetadata(tokenId).then((result) => {
          if (mintRunId.current !== runId) return; // stale run, ignore
          setMintedTokens((prev) =>
            prev.map((t) => (t.tokenId === tokenId ? result : t)),
          );
        });
      });
    } catch (e) {
      setTransacting(false);
      tx.error(e);
    }
  }

  // Chain the drop lives on
  const chainName = web3Config.chains.find(
    (chain) => chain.id === chainId,
  )?.name;

  if (stack?.phase === StackPhase.NOT_CONFIGURED) {
    return (
      <Wrapper className="tl-mint-root">
        <Caption className="text-muted-foreground text-center tl-mint-not-configured-text">
          Sale not yet configured
        </Caption>
      </Wrapper>
    );
  }

  return stack ? (
    <>
      {/* Info Section */}
      <Wrapper className="gap-y-8 tl-mint-root">
        {/* Top Section */}
        <div className="flex justify-between items-center tl-mint-top-section">
          <Caption className="flex gap-x-1 items-center tl-mint-phase">
            {(stack.phase === StackPhase.PRESALE ||
              stack.phase === StackPhase.PUBLIC_SALE) && <PulseDot />}
            {mintPhaseToText(stack.phase)}
          </Caption>
          <Caption className="text-accent-foreground tl-mint-supply">
            {(stack.data.initialSupply - stack.data.supply).toString()}
            {stack.data.initialSupply.toString().length > 6
              ? ""
              : `/${stack.data.initialSupply.toString()}`}{" "}
            minted
          </Caption>
        </div>
        {/* Middle Section */}
        <div className="flex flex-col gap-y-6 sm:flex-row sm:justify-between sm:items-start sm:gap-x-4 tl-mint-middle-section">
          <MintPriceBlock
            label={stack.phase === StackPhase.ENDED ? "Sale price:" : "Price:"}
            price={BigInt(Math.max(numToMint, 1)) * price}
            protocolFee={
              [StackPhase.PRESALE, StackPhase.PUBLIC_SALE].includes(stack.phase)
                ? BigInt(Math.max(numToMint, 1)) * stack.protocolFee
                : null
            }
            ethUsd={ethUsd}
          />
          {[StackPhase.PRESALE, StackPhase.PUBLIC_SALE].includes(
            stack.phase,
          ) && (
            <div className="flex flex-col gap-y-2 items-stretch sm:items-end tl-mint-middle-right-section">
              <Caption className="uppercase text-muted-foreground tl-mint-allowance-caption">
                Allowance: {numCanMint}
              </Caption>
              <Counter
                fullWidthOnMobile
                count={numToMint}
                min={1}
                max={Math.min(numCanMint, 20)}
                onIncrement={() =>
                  setNumToMint((prevNumToMint) => prevNumToMint + 1)
                }
                onDecrement={() =>
                  setNumToMint((prevNumToMint) => prevNumToMint - 1)
                }
                onMax={(value) => setNumToMint(value)}
              />
            </div>
          )}
        </div>
        {/* Bottom Section */}
        {[
          StackPhase.UPCOMING,
          StackPhase.PRESALE,
          StackPhase.PUBLIC_SALE,
        ].includes(stack.phase) && (
          <div className="flex flex-col gap-y-4 tl-mint-bottom-section">
            {crossChainEnabled && (
              <PayOnSelect
                chains={payChains}
                balances={balances}
                onOpen={loadBalances}
                payChainId={payChainId}
                onPayChainChange={setPayChainId}
                destinationChainId={chainId}
                isCrossChain={isCrossChain}
                quote={quote}
                quoteLoading={quoteLoading}
                quoteError={quoteError}
                disabled={transacting}
              />
            )}
            <GiftRecipient
              onRecipientChange={(address, invalid) => {
                setRecipientOverride(address);
                setGiftRecipientInvalid(invalid);
              }}
            />
            {address ? (
              <Button
                disabled={
                  transacting ||
                  !!mintButtonMessage ||
                  !!pendingRequestUrl ||
                  (isCrossChain &&
                    (quoteLoading || !!quoteError || totalCost === null))
                }
                className="h-12 uppercase tl-mint-button"
                onClick={mint}
              >
                Mint
              </Button>
            ) : (
              <Button
                onClick={() => {
                  openConnectModal();
                }}
                className="h-12 uppercase tl-mint-connect-button"
              >
                Connect Wallet
              </Button>
            )}
            {recipient && (
              <div className="flex justify-start items-center tl-mint-recipient-section">
                <Caption className="text-[10px] uppercase text-muted-foreground tl-mint-recipient-display">
                  You are minting to {abbreviateAddress(recipient)}
                  {chainName && ` on ${chainName}`}
                </Caption>
              </div>
            )}
            {pendingRequestUrl ? (
              <PendingPaymentNotice url={pendingRequestUrl} />
            ) : (
              mintButtonMessage && (
                <Caption className="text-destructive text-center tl-mint-disabled-text">
                  {mintButtonMessage}
                </Caption>
              )
            )}
          </div>
        )}
        {/* Success dialog */}
        <Dialog open={successDialogOpen} onOpenChange={setSuccessDialogOpen}>
          <DialogContent className="max-h-[calc(100vh-2rem)] overflow-auto tl-mint-success-dialog-root">
            <DialogHeader>
              <DialogTitle>Your Minted Tokens</DialogTitle>
            </DialogHeader>
            <div className="flex flex-wrap gap-4 justify-center tl-mint-recipient-dialog">
              {mintedTokens.length > 0 ? (
                mintedTokens
                  .sort((a, b) => a.tokenId - b.tokenId)
                  .map((token) => (
                    <div
                      className={`flex flex-col gap-y-1 ${
                        mintedTokens.length === 1 ? "w-full" : "w-48"
                      } tl-mint-success-token-root`}
                    >
                      <div className="aspect-square w-full flex justify-center rounded-md overflow-hidden items-center border-(length:--border-width) border-input tl-mint-success-token-image">
                        {token.imageUri ? (
                          <img
                            src={uriToUrl(token.imageUri)}
                            alt={token.title ?? `Token #${token.tokenId}`}
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <div className="w-full h-full bg-muted/60 animate-pulse tl-mint-success-token-placeholder" />
                        )}
                      </div>
                      <div className="mt-1 flex justify-between items-center tl-mint-success-token-text">
                        <Caption
                          className={`tl-mint-success-token-title ${
                            token.imageUri ? "" : "animate-pulse"
                          }`}
                        >
                          {token.imageUri
                            ? (token.title ?? `Token #${token.tokenId}`)
                            : "Loading…"}
                        </Caption>
                        <a
                          href={nftViewUrl({
                            chainId,
                            contractAddress,
                            tokenId: token.tokenId,
                            openSeaRoute: "item",
                          })}
                          target="_blank"
                        >
                          <Caption className="hover:underline underline-offset-2 flex gap-x-1 items-center tl-mint-success-view-on-opensea-text">
                            View
                            <SquareArrowUpRightIcon className="size-3" />
                          </Caption>
                        </a>
                      </div>
                    </div>
                  ))
              ) : (
                <Paragraph className="animate-pulse tl-mint-success-loading-text">
                  Fetching token data...
                </Paragraph>
              )}
            </div>
          </DialogContent>
        </Dialog>
      </Wrapper>
      {/* Countdown Timer */}
      {countdownTimestamp && (
        <CountdownTimer
          label={
            stack.phase === StackPhase.UPCOMING
              ? "Mint opens in"
              : stack.phase === StackPhase.PRESALE
                ? "Presale ends in"
                : stack.phase === StackPhase.PUBLIC_SALE
                  ? "Sale ends in"
                  : ""
          }
          endTime={countdownTimestamp}
        />
      )}
      {/* View on transient/opensea */}
      <Caption className="w-fit mt-2 hover:underline underline-offset-2 tl-mint-view-on-transient-text">
        <a
          href={mintPageViewUrl({
            chainId,
            contractAddress,
            slug,
            viewOnTransient,
          })}
          target="_blank"
          className="flex gap-x-1 items-center"
        >
          View on {marketplaceName(viewOnTransient)}
          <SquareArrowUpRightIcon className="size-3" />
        </a>
      </Caption>
    </>
  ) : null;
};

export const MintPage721 = ({
  chainId,
  contractAddress,
  mintContractAddress,
  allowlistUrl,
  slug,
  refreshInterval,
  viewOnTransient = true,
}: {
  chainId: number;
  contractAddress: string;
  mintContractAddress: string;
  allowlistUrl: string;
  slug: string;
  refreshInterval: number;
  viewOnTransient?: boolean;
}) => {
  return (
    <Component lazyPlaceholderClassName="min-h-56">
      <MintPage721Component
        chainId={chainId}
        contractAddress={contractAddress}
        mintContractAddress={mintContractAddress}
        allowlistUrl={allowlistUrl}
        slug={slug}
        refreshInterval={refreshInterval}
        viewOnTransient={viewOnTransient}
      />
    </Component>
  );
};
