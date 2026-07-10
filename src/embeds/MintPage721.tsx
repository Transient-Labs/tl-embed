import { Component } from "@/components/Component";
import { CountdownTimer } from "@/components/Countdown";
import { Button } from "@/components/ui/button";
import { Caption, Paragraph, Title2 } from "@/components/ui/typography";
import { web3Config } from "@/components/Web3Provider";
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
  toastError,
  uriToUrl,
} from "@/lib/utils";
import { StandardMerkleTree } from "@openzeppelin/merkle-tree";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { Address, formatEther, isAddress, parseAbi } from "viem";
import { useAccount } from "wagmi";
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
import { Input } from "@/components/ui/input";
import { SquareArrowUpRightIcon } from "lucide-react";
import { ERC721_TRANSFER } from "@/lib/constants";
import { triggerMint721Event } from "@/lib/events";
import { useModal } from "connectkit";
import { Wrapper } from "@/components/Wrapper";
import { TransactingDialog } from "@/components/TransactingDialog";
import { useSharedRpcPolling } from "@/hooks/useSharedRpcPolling";
import { rpcQueryKeys } from "@/lib/rpcQueryKeys";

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
  const { address, chainId: currentChainId } = useAccount();
  const { setOpen: openCkModal } = useModal();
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
  const [recipientDialogOpen, setRecipientDialogOpen] = useState(false);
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

      if (data[0].result && data[1].result && data[2].result) {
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
  }, [numCanMint, recipient, allowlistInfo, stack]);

  // Mint
  async function mint() {
    if (!address) return;
    if (!recipient) return;
    if (!stack) return;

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
        address: mintContractAddress as Address,
        abi: parseAbi([
          "function purchase(address nftAddress, address recipient, uint256 numberToMint, uint256 presaleNumberCanMint, bytes32[] calldata proof) external payable",
        ]),
        functionName: "purchase",
        value: BigInt(numToMint) * (price + stack.protocolFee),
        args: [
          contractAddress as Address,
          recipient,
          BigInt(numToMint),
          stack.phase === StackPhase.PRESALE
            ? allowlistInfo!.numCanMint
            : BigInt(0),
          (stack.phase === StackPhase.PRESALE
            ? allowlistInfo!.proof
            : []) as `0x${string}`[],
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
      toast.success("Transaction successful!");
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
        .filter((log) => log.topics[0] === ERC721_TRANSFER)
        .map((log) => parseInt(log.topics[3]!, 16))
        .sort((a, b) => a - b);

      // Seed placeholder cards BEFORE opening the dialog so stale tokens from a
      // previous mint don't flash, then close the tx modal and open success.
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
      toastError(e);
    }
  }

  return stack && stack.phase !== StackPhase.NOT_CONFIGURED ? (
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
        <div className="flex justify-between items-center tl-mint-middle-section">
          <div className="flex flex-col gap-y-2 tl-mint-middle-left-section">
            {[StackPhase.PRESALE, StackPhase.PUBLIC_SALE].includes(
              stack.phase,
            ) && (
              <Caption className="tl-mint-allowance-caption">
                Allowance: {numCanMint}
              </Caption>
            )}
            {[StackPhase.ENDED].includes(stack.phase) && (
              <Caption className="tl-mint-price-caption">Sale price:</Caption>
            )}
            <Title2 className="tl-mint-price">{formatEther(price)} ETH</Title2>
            {[StackPhase.PRESALE, StackPhase.PUBLIC_SALE].includes(
              stack.phase,
            ) && (
              <Caption className="text-muted-foreground tl-mint-protocol-fee-caption">
                + {formatEther(stack.protocolFee)} ETH mint fee
              </Caption>
            )}
          </div>
          {[StackPhase.PRESALE, StackPhase.PUBLIC_SALE].includes(
            stack.phase,
          ) && (
            <div className="flex flex-col gap-y-2 tl-mint-middle-right-section">
              <Counter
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
          <div className="flex flex-col gap-y-2 tl-mint-bottom-section">
            {address ? (
              <Button
                disabled={!!mintButtonMessage}
                className="tl-mint-button"
                onClick={mint}
              >
                Mint
              </Button>
            ) : (
              <Button
                onClick={() => {
                  openCkModal(true);
                }}
                className="tl-mint-connect-button"
              >
                Connect Wallet
              </Button>
            )}
            {recipient && (
              <div className="flex justify-start gap-x-4 items-center tl-mint-recipient-section">
                <Caption className="text-accent-foreground tl-mint-recipient-display">
                  Minting for {abbreviateAddress(recipient)}
                </Caption>
                <Button
                  variant="link"
                  size="sm"
                  className="w-fit px-0 py-0 text-xs text-accent-foreground font-bold tl-mint-to-other-button"
                  onClick={() => setRecipientDialogOpen(true)}
                >
                  Change
                </Button>
              </div>
            )}
            {mintButtonMessage && (
              <Caption className="text-destructive text-center mt-2 tl-mint-disabled-text">
                {mintButtonMessage}
              </Caption>
            )}
          </div>
        )}
        {/* Recipient dialog */}
        <Dialog
          open={recipientDialogOpen}
          onOpenChange={setRecipientDialogOpen}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Mint For Another Wallet</DialogTitle>
            </DialogHeader>
            <div className="flex flex-col gap-y-4 tl-mint-recipient-dialog">
              <Input
                type="text"
                id="other-recipient-input"
                placeholder="0x..."
                className="tl-mint-recipient-input"
              />
              <Button
                className="w-fit tl-mint-save-recipient"
                onClick={() => {
                  const recipientAddress = (
                    document.getElementById(
                      "other-recipient-input",
                    ) as HTMLInputElement
                  ).value;

                  if (!recipientAddress) {
                    toast.error("Please enter a recipient address");
                    return;
                  }
                  if (!isAddress(recipientAddress.toLowerCase())) {
                    toast.error("Invalid recipient address");
                    return;
                  }

                  toast.success(
                    `${abbreviateAddress(
                      recipientAddress,
                    )} is the new recipient`,
                  );
                  setRecipientOverride(recipientAddress as Address);
                  setRecipientDialogOpen(false);
                }}
              >
                Save Recipient
              </Button>
            </div>
          </DialogContent>
        </Dialog>
        {/* Transaction dialog */}
        <TransactingDialog transacting={transacting} />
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
