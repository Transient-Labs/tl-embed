import { web3Config } from "@/components/Web3Provider";
import { Address, ListingType, RpcUrls } from "@/lib/types";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import {
  formatEther,
  parseAbi,
  parseAbiItem,
  parseEther,
  zeroAddress,
} from "viem";
import { useAccount } from "wagmi";
import {
  getPublicClient,
  readContract,
  switchChain,
  waitForTransactionReceipt,
  writeContract,
} from "wagmi/actions";
import dayjs from "dayjs";
import { Caption, Title3, Paragraph } from "@/components/ui/typography";
import { AddressDisplay } from "@/components/AddressDisplay";
import { CountdownTimer } from "@/components/Countdown";
import { Button } from "@/components/ui/button";
import { useModal } from "connectkit";
import { Component } from "@/components/Component";
import { chainIdToName, toastError } from "@/lib/utils";
import { SquareArrowOutUpRightIcon } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { config } from "@/lib/constants";
import {
  triggerAuctionBidEvent,
  triggerAuctionSettleEvent,
  triggerBuyNowEvent,
} from "@/lib/events";
import { Wrapper } from "@/components/Wrapper";
import { TransactingDialog } from "@/components/TransactingDialog";

const AuctionComponent = ({
  chainId,
  contractAddress,
  tokenId,
  auctionHouseAddress,
  refreshInterval,
  viewOnTransient,
}: {
  chainId: number;
  contractAddress: string;
  tokenId: number;
  auctionHouseAddress: string;
  refreshInterval: number;
  viewOnTransient: boolean;
}) => {
  const chainRpcUrlKey = useMemo((): keyof RpcUrls | undefined => {
    switch (chainId) {
      case 1:
        return "ethereum";
      case 11155111:
        return "sepolia";
      case 360:
        return "shape";
      case 11011:
        return "shapeSepolia";
      case 8453:
        return "base";
      case 84532:
        return "baseSepolia";
      case 42161:
        return "arbitrum";
      case 421614:
        return "arbitrumSepolia";
      default:
        return undefined;
    }
  }, [chainId]);
  const hasAuctionHistoryRpc =
    !!chainRpcUrlKey && !!config?.rpcUrls?.[chainRpcUrlKey];
  const { address, chainId: currentChainId } = useAccount();
  const { setOpen: openCkModal } = useModal();
  const [saleState, setSaleState] = useState<
    "NA" | "UPCOMING" | "LIVE" | "ENDED"
  >("NA");
  const [priceLabel, setPriceLabel] = useState("");
  const [priceToShow, setPriceToShow] = useState("");
  const [countdownTimestamp, setCountdownTimestamp] = useState<number | null>(
    null,
  );
  const [open, setOpen] = useState(false);
  const [bid, setBid] = useState<bigint | null>(null);
  const [minBid, setMinBid] = useState<bigint | null>(null);
  const [transacting, setTransacting] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const resolveDurationString = (seconds: number): string => {
    const hours = Math.floor(seconds / 3600);
    if (hours > 48) {
      return `${hours / 24} day`;
    }
    return `${hours} hour`;
  };

  const { data: listing, refetch: refetchListing } = useQuery({
    queryKey: [
      chainId,
      contractAddress,
      tokenId,
      auctionHouseAddress,
      "auction-lookup",
    ],
    queryFn: async () => {
      const r = await readContract(web3Config, {
        address: auctionHouseAddress as Address,
        abi: parseAbi([
          "function getListing(address nftAddress, uint256 tokenId) view returns ((uint8 type_, bool zeroProtocolFee, address seller, address payoutReceiver, address currencyAddress, uint256 openTime, uint256 reservePrice, uint256 buyNowPrice, uint256 startTime, uint256 duration, address recipient, address highestBidder, uint256 highestBid, uint256 id))",
        ]),
        functionName: "getListing",
        args: [contractAddress as Address, BigInt(tokenId)],
        chainId,
      });

      const l = {
        ...r,
        startTime: Number(r.startTime),
        openTime: Number(r.openTime),
        duration: Number(r.duration),
        type_: r.type_ as ListingType, // eslint-disable-line no-underscore-dangle
      };

      // set states
      if (l.seller === zeroAddress) {
        setSaleState("NA");
        setPriceLabel("");
        setCountdownTimestamp(null);
        setPriceToShow("");
      } else {
        const now = dayjs().unix();
        if (now < l.openTime) {
          setSaleState("UPCOMING");
          setCountdownTimestamp(l.openTime);
          if (l.type_ === ListingType.BUY_NOW) {
            setPriceLabel("Price");
            setPriceToShow(formatEther(l.buyNowPrice));
          } else {
            setPriceLabel("Reserve Price");
            setPriceToShow(formatEther(l.reservePrice));
          }
        } else if (l.startTime && now > l.startTime + l.duration) {
          setSaleState("ENDED");
          setPriceLabel("Winning Bid");
          setCountdownTimestamp(null);
          setPriceToShow(formatEther(l.highestBid));
        } else {
          setSaleState("LIVE");
          // set price label
          if (l.highestBidder !== zeroAddress) {
            setPriceLabel("Current Bid");
            setPriceToShow(formatEther(l.highestBid));
          } else {
            if (l.type_ === ListingType.BUY_NOW) {
              setPriceLabel("Price");
              setPriceToShow(formatEther(l.buyNowPrice));
            } else {
              setPriceLabel("Reserve Price");
              setPriceToShow(formatEther(l.reservePrice));
            }
          }
          // set countdown timestamp
          if (l.startTime) {
            setCountdownTimestamp(l.startTime + l.duration);
          }
        }
      }

      return l;
    },
    refetchInterval: refreshInterval < 1000 ? 1000 : refreshInterval,
    refetchOnWindowFocus: true,
  });

  const {
    data: logs,
    error: logsError,
    isFetching: logsLoading,
  } = useQuery({
    queryKey: [
      chainId,
      contractAddress,
      tokenId,
      auctionHouseAddress,
      "auction-history",
    ],
    queryFn: async () => {
      const client = getPublicClient(web3Config, { chainId });
      if (!client) return [];

      const listLogs = await client.getLogs({
        address: auctionHouseAddress as Address,
        event: parseAbiItem([
          "struct Listing { uint8 type_; bool zeroProtocolFee; address seller; address payoutReceiver; address currencyAddress; uint256 openTime; uint256 reservePrice; uint256 buyNowPrice; uint256 startTime; uint256 duration; address recipient; address highestBidder; uint256 highestBid; uint256 id; }",
          "event ListingConfigured(address indexed sender, address indexed nftAddress, uint256 indexed tokenId, Listing listing)",
        ]),
        args: {
          nftAddress: contractAddress as Address,
          tokenId: BigInt(tokenId),
        },
        fromBlock: "earliest",
        toBlock: "latest",
      });

      const listCanceledLogs = await client.getLogs({
        address: auctionHouseAddress as Address,
        event: parseAbiItem([
          "struct Listing { uint8 type_; bool zeroProtocolFee; address seller; address payoutReceiver; address currencyAddress; uint256 openTime; uint256 reservePrice; uint256 buyNowPrice; uint256 startTime; uint256 duration; address recipient; address highestBidder; uint256 highestBid; uint256 id; }",
          "event ListingCanceled(address indexed sender, address indexed nftAddress, uint256 indexed tokenId, Listing listing)",
        ]),
        args: {
          nftAddress: contractAddress as Address,
          tokenId: BigInt(tokenId),
        },
        fromBlock: "earliest",
        toBlock: "latest",
      });

      const bidLogs = await client.getLogs({
        address: auctionHouseAddress as Address,
        event: parseAbiItem([
          "struct Listing { uint8 type_; bool zeroProtocolFee; address seller; address payoutReceiver; address currencyAddress; uint256 openTime; uint256 reservePrice; uint256 buyNowPrice; uint256 startTime; uint256 duration; address recipient; address highestBidder; uint256 highestBid; uint256 id; }",
          "event AuctionBid(address indexed sender, address indexed nftAddress, uint256 indexed tokenId, Listing listing)",
        ]),
        args: {
          nftAddress: contractAddress as Address,
          tokenId: BigInt(tokenId),
        },
        fromBlock: "earliest",
        toBlock: "latest",
      });

      const auctionSettleLogs = await client.getLogs({
        address: auctionHouseAddress as Address,
        event: parseAbiItem([
          "struct Listing { uint8 type_; bool zeroProtocolFee; address seller; address payoutReceiver; address currencyAddress; uint256 openTime; uint256 reservePrice; uint256 buyNowPrice; uint256 startTime; uint256 duration; address recipient; address highestBidder; uint256 highestBid; uint256 id; }",
          "event AuctionSettled(address indexed sender, address indexed nftAddress, uint256 indexed tokenId, Listing listing)",
        ]),
        args: {
          nftAddress: contractAddress as Address,
          tokenId: BigInt(tokenId),
        },
        fromBlock: "earliest",
        toBlock: "latest",
      });

      const buyNowLogs = await client.getLogs({
        address: auctionHouseAddress as Address,
        event: parseAbiItem([
          "struct Listing { uint8 type_; bool zeroProtocolFee; address seller; address payoutReceiver; address currencyAddress; uint256 openTime; uint256 reservePrice; uint256 buyNowPrice; uint256 startTime; uint256 duration; address recipient; address highestBidder; uint256 highestBid; uint256 id; }",
          "event BuyNowFulfilled(address indexed sender, address indexed nftAddress, uint256 indexed tokenId, address recipient, Listing listing)",
        ]),
        args: {
          nftAddress: contractAddress as Address,
          tokenId: BigInt(tokenId),
        },
        fromBlock: "earliest",
        toBlock: "latest",
      });

      const logs: {
        type: string;
        data: any;
      }[] = [];

      logs.push(...listLogs.map((log) => ({ type: "list", data: log })));
      logs.push(
        ...listCanceledLogs.map((log) => ({
          type: "cancel",
          data: log,
        })),
      );
      logs.push(...bidLogs.map((log) => ({ type: "bid", data: log })));
      logs.push(
        ...auctionSettleLogs.map((log) => ({
          type: "settle",
          data: log,
        })),
      );
      logs.push(...buyNowLogs.map((log) => ({ type: "buyNow", data: log })));

      logs.sort((a, b) => Number(b.data.blockNumber - a.data.blockNumber));

      return logs;
    },
    enabled: historyOpen && hasAuctionHistoryRpc,
    staleTime: 60_000,
  });

  const { data: tokenOwner } = useQuery({
    queryKey: [
      chainId,
      contractAddress,
      tokenId,
      auctionHouseAddress,
      "token-owner",
    ],
    queryFn: async () => {
      return readContract(web3Config, {
        address: contractAddress as Address,
        abi: parseAbi([
          "function ownerOf(uint256 tokenId) view returns (address)",
        ]),
        functionName: "ownerOf",
        args: [BigInt(tokenId)],
        chainId,
      });
    },
    refetchInterval: 10_000,
  });

  const refetchAll = () => {
    refetchListing();
  };

  const latestSalePrice: bigint | undefined = useMemo(() => {
    if (!logs) return undefined;
    for (let i = 0; i < logs.length; i++) {
      const log = logs[i];
      if (["settle", "buyNow"].includes(log.type)) {
        return log.type === "settle"
          ? log.data.args.listing.highestBid
          : log.data.args.listing.buyNowPrice;
      }
    }
    return undefined;
  }, [logs]);

  useEffect(() => {
    if (listing) {
      if (listing.highestBidder === zeroAddress) {
        setMinBid(listing.reservePrice);
      } else {
        readContract(web3Config, {
          address: auctionHouseAddress as Address,
          abi: parseAbi([
            "function getNextBid(address nftAddress, uint256 tokenId) view returns (uint256)",
          ]),
          functionName: "getNextBid",
          args: [contractAddress as Address, BigInt(tokenId)],
          chainId,
        }).then((value) => {
          setMinBid(value as bigint);
        });
      }
    }
  }, [listing]);

  async function sendBid() {
    if (!address) return;
    if (!bid) return;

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
        address: auctionHouseAddress as Address,
        abi: parseAbi([
          "function bid(address nftAddress, uint256 tokenId, address recipient, uint256 amount) payable",
        ]),
        functionName: "bid",
        args: [contractAddress as Address, BigInt(tokenId), address, bid],
        value: bid,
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
        toast.success("You are the highest bidder!");
        setBid(null);
        setOpen(false);
        triggerAuctionBidEvent({
          sender: address,
          chainId,
          contractAddress: contractAddress as Address,
          tokenId,
          listing,
        });
        refetchAll();
      }
    } catch (e) {
      setTransacting(false);
      toastError(e);
    }
  }

  async function sendBuyNow() {
    if (!address) return;
    if (!listing) return;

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
        address: auctionHouseAddress as Address,
        abi: parseAbi([
          "function buyNow(address nftAddress, uint256 tokenId, address recipient) payable",
        ]),
        functionName: "buyNow",
        args: [contractAddress as Address, BigInt(tokenId), address],
        value: listing.buyNowPrice,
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
        toast.success("You own this piece!");
        setOpen(false);
        triggerBuyNowEvent({
          sender: address,
          chainId,
          contractAddress: contractAddress as Address,
          tokenId,
          listing,
        });
        refetchAll();
      }
    } catch (e) {
      setTransacting(false);
      toastError(e);
    }
  }

  async function sendSettleAuction() {
    if (!address) return;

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
        address: auctionHouseAddress as Address,
        abi: parseAbi([
          "function settleAuction(address nftAddress, uint256 tokenId)",
        ]),
        functionName: "settleAuction",
        args: [contractAddress as Address, BigInt(tokenId)],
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
        toast.success("Auction settled!");
        setOpen(false);
        triggerAuctionSettleEvent({
          sender: address,
          chainId,
          contractAddress: contractAddress as Address,
          tokenId,
          listing,
        });
        refetchAll();
      }
    } catch (e) {
      setTransacting(false);
      toastError(e);
    }
  }

  return listing ? (
    <>
      <Wrapper className="tl-auction-root">
        {["UPCOMING", "LIVE", "ENDED"].includes(saleState) ? (
          <div className="tl-auction-top-section">
            <Caption className="tl-auction-price-label">{priceLabel}</Caption>
            <Title3 className="tl-auction-price-display">
              {priceToShow} ETH
            </Title3>
            {listing.highestBidder !== zeroAddress && (
              <div className="mt-1 tl-auction-highest-bidder-section">
                {saleState === "LIVE" && (
                  <Caption className="tl-auction-highest-bidder-display">
                    by <AddressDisplay address={listing.highestBidder} />
                  </Caption>
                )}
                {saleState === "ENDED" && (
                  <Paragraph className="tl-auction-highest-bidder-display">
                    by <AddressDisplay address={listing.highestBidder} />
                  </Paragraph>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="flex justify-between tl-auction-empty-state-container">
            {latestSalePrice && (
              <div>
                <Caption>Last sold</Caption>
                <Title3>{formatEther(latestSalePrice)} ETH</Title3>
              </div>
            )}
            <div>
              <Caption>Owned by</Caption>
              <Title3>
                <AddressDisplay address={tokenOwner || ""} />
              </Title3>
            </div>
          </div>
        )}
        {address ? (
          <>
            {saleState === "LIVE" && (
              <div className="w-full flex flex-col gap-y-2 tl-auction-button-group">
                {listing.type_ !== ListingType.BUY_NOW && (
                  <Button
                    className="tl-auction-submit-bid-button"
                    onClick={() => {
                      setBid(minBid);
                      setOpen(true);
                    }}
                  >
                    Submit a Bid
                  </Button>
                )}
                {[
                  ListingType.RESERVE_AUCTION_PLUS_BUY_NOW,
                  ListingType.BUY_NOW,
                ].includes(listing.type_) && (
                  <Button
                    className="tl-auction-buy-now-button"
                    variant={
                      listing.type_ === ListingType.BUY_NOW
                        ? "default"
                        : "outline"
                    }
                    disabled={transacting}
                    onClick={sendBuyNow}
                  >
                    Buy Now
                    {listing.type_ ===
                      ListingType.RESERVE_AUCTION_PLUS_BUY_NOW &&
                      ` (${formatEther(listing.buyNowPrice)} ETH)`}
                  </Button>
                )}
              </div>
            )}
            {saleState === "ENDED" &&
              (address === listing.highestBidder ||
                address === listing.seller) && (
                <Button
                  className="tl-auction-settle-button"
                  disabled={transacting}
                  onClick={sendSettleAuction}
                >
                  Settle Auction
                </Button>
              )}
          </>
        ) : ["LIVE", "ENDED"].includes(saleState) ? (
          <Button
            onClick={() => {
              openCkModal(true);
            }}
            className="tl-auction-connect-button"
          >
            Connect Wallet
          </Button>
        ) : null}
        {[
          ListingType.RESERVE_AUCTION,
          ListingType.RESERVE_AUCTION_PLUS_BUY_NOW,
        ].includes(listing.type_) &&
          saleState === "LIVE" &&
          !listing.startTime && (
            <Caption className="tl-auction-duration-caption">
              Submitting a bid will start a{" "}
              {resolveDurationString(listing.duration)} auction
            </Caption>
          )}
        <div className="w-full flex justify-between tl-auction-bottom-text-section">
          <a
            href={`https://${
              viewOnTransient ? "transient.xyz/nfts" : "opensea.io/assets"
            }/${chainIdToName(chainId)}/${contractAddress}/${tokenId}`}
            target="_blank"
            rel="noreferrer noopener"
          >
            <Caption className="hover:underline underline-offset-2 flex gap-x-1 items-center tl-auction-view-on-transient-text">
              View on {viewOnTransient ? "Transient" : "OpenSea"}
              <SquareArrowOutUpRightIcon className="size-3" />
            </Caption>
          </a>
          {hasAuctionHistoryRpc && (
            <Dialog
              open={historyOpen}
              onOpenChange={(nextOpen) => {
                setHistoryOpen(nextOpen);
              }}
            >
              <DialogTrigger>
                <Caption className="cursor-pointer hover:underline underline-offset-2 tl-auction-bids-caption">
                  View Auction History
                </Caption>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle className="tl-auction-history-title">
                    Auction History
                  </DialogTitle>
                </DialogHeader>
                <div className="w-full flex flex-col gap-y-2 mt-4 max-h-[60vh] overflow-y-auto tl-auction-history-group">
                  {logsLoading && (
                    <Paragraph className="tl-auction-history-loading">
                      Loading auction history...
                    </Paragraph>
                  )}
                  {logsError && (
                    <Paragraph className="tl-auction-history-error">
                      Unable to load auction history.
                    </Paragraph>
                  )}
                  {!logsLoading && !logsError && logs?.length === 0 && (
                    <Paragraph className="tl-auction-history-empty">
                      No auction history found.
                    </Paragraph>
                  )}
                  {!logsLoading &&
                    !logsError &&
                    logs?.map((log) => (
                      <div
                        className="w-full flex justify-between pb-1 border-b border-border/20 tl-auction-bid"
                        key={`${log.data.transactionHash}-${log.data.transactionIndex}`}
                      >
                        {log.type === "list" && (
                          <Paragraph className="tl-auction-history-list-entry">
                            <AddressDisplay address={log.data.args.sender!} />{" "}
                            listed the token
                          </Paragraph>
                        )}
                        {log.type === "cancel" && (
                          <Paragraph className="tl-auction-history-cancel-entry">
                            <AddressDisplay address={log.data.args.sender!} />{" "}
                            delisted the token
                          </Paragraph>
                        )}
                        {log.type === "bid" && (
                          <Paragraph className="tl-auction-history-bid-entry">
                            <AddressDisplay address={log.data.args.sender!} />{" "}
                            bid {formatEther(log.data.args.listing!.highestBid)}{" "}
                            ETH
                          </Paragraph>
                        )}
                        {log.type === "settle" && (
                          <Paragraph className="tl-auction-history-settle-entry">
                            <AddressDisplay
                              address={log.data.args.listing!.highestBidder}
                            />{" "}
                            won the auction for{" "}
                            {formatEther(log.data.args.listing!.highestBid)} ETH
                          </Paragraph>
                        )}
                        {log.type === "buyNow" && (
                          <Paragraph className="tl-auction-history-buy-now-entry">
                            <AddressDisplay address={log.data.args.sender!} />{" "}
                            bought for{" "}
                            {formatEther(log.data.args.listing!.buyNowPrice)}{" "}
                            ETH
                          </Paragraph>
                        )}
                      </div>
                    ))}
                </div>
              </DialogContent>
            </Dialog>
          )}
        </div>
        <Dialog
          open={open}
          onOpenChange={(nextOpen) => {
            setBid(nextOpen ? minBid : null);
            setOpen(nextOpen);
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="tl-auction-bid-title">
                Submit a Bid
              </DialogTitle>
            </DialogHeader>
            <div className="w-full tl-auction-bid-root">
              <div className="w-full flex gap-2 tl-auction-bid-input-group">
                <div className="relative w-full">
                  <Input
                    type="number"
                    className="tl-auction-bid-input"
                    placeholder={formatEther(minBid || BigInt(0))}
                    defaultValue={parseFloat(formatEther(minBid || BigInt(0)))}
                    onChange={(e) => {
                      setBid(
                        e.target.value ? parseEther(e.target.value) : null,
                      );
                    }}
                  />
                  <Paragraph className="absolute right-2 top-1/2 -translate-y-1/2 text-foreground/50">
                    ETH
                  </Paragraph>
                </div>
                <Button
                  className="tl-auction-bid-button"
                  disabled={
                    bid === null ||
                    minBid === null ||
                    bid < minBid ||
                    transacting
                  }
                  onClick={sendBid}
                >
                  Bid
                </Button>
              </div>
              <Caption className="mt-4 tl-auction-min-bid">
                Minimum Bid: {formatEther(minBid || BigInt(0))} ETH
              </Caption>
              <Caption className="mt-2 font-light text-[10px]">
                Bids in an auction are final and cannot be withdrawn. If you're
                outbid, your funds are automatically returned. Plus, if a bid is
                placed in the last five minutes, the auction extends to keep the
                competition fair.
              </Caption>
            </div>
          </DialogContent>
        </Dialog>
        <TransactingDialog transacting={transacting} />
      </Wrapper>
      {["UPCOMING", "LIVE"].includes(saleState) && countdownTimestamp && (
        <CountdownTimer
          label={`Auction ${saleState === "UPCOMING" ? "opens" : "ends"}`}
          endTime={countdownTimestamp}
        />
      )}
    </>
  ) : null;
};

export const Auction = ({
  chainId,
  contractAddress,
  tokenId,
  auctionHouseAddress,
  refreshInterval,
  viewOnTransient = true,
}: {
  chainId: number;
  contractAddress: string;
  tokenId: number;
  auctionHouseAddress: string;
  refreshInterval: number;
  viewOnTransient?: boolean;
}) => {
  return (
    <Component lazyPlaceholderClassName="min-h-56">
      <AuctionComponent
        chainId={chainId}
        contractAddress={contractAddress}
        tokenId={tokenId}
        auctionHouseAddress={auctionHouseAddress}
        refreshInterval={refreshInterval}
        viewOnTransient={viewOnTransient}
      />
    </Component>
  );
};
