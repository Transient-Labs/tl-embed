import { Address, ListingType, RpcUrls } from "@/lib/types";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  decodeEventLog,
  encodeAbiParameters,
  encodeEventTopics,
  formatEther,
  parseAbi,
  parseEther,
  zeroAddress,
} from "viem";
import { useAccount, useConfig } from "wagmi";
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
import { useConnectModal } from "@/components/TLContext";
import { Component } from "@/components/Component";
import { useTxStatus } from "@/hooks/useTxStatus";
import { TxButtonLabel, TxStatusSlot } from "@/components/TxStatus";
import { marketplaceName, nftViewUrl } from "@/lib/utils";
import { SquareArrowOutUpRightIcon } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { getConfig } from "@/lib/constants";
import {
  triggerAuctionBidEvent,
  triggerAuctionSettleEvent,
  triggerBuyNowEvent,
} from "@/lib/events";
import { Wrapper } from "@/components/Wrapper";
import { useSharedRpcPolling } from "@/hooks/useSharedRpcPolling";
import { rpcQueryKeys } from "@/lib/rpcQueryKeys";

const auctionHistoryAbi = parseAbi([
  "struct Listing { uint8 type_; bool zeroProtocolFee; address seller; address payoutReceiver; address currencyAddress; uint256 openTime; uint256 reservePrice; uint256 buyNowPrice; uint256 startTime; uint256 duration; address recipient; address highestBidder; uint256 highestBid; uint256 id; }",
  "event ListingConfigured(address indexed sender, address indexed nftAddress, uint256 indexed tokenId, Listing listing)",
  "event ListingCanceled(address indexed sender, address indexed nftAddress, uint256 indexed tokenId, Listing listing)",
  "event AuctionBid(address indexed sender, address indexed nftAddress, uint256 indexed tokenId, Listing listing)",
  "event AuctionSettled(address indexed sender, address indexed nftAddress, uint256 indexed tokenId, Listing listing)",
  "event BuyNowFulfilled(address indexed sender, address indexed nftAddress, uint256 indexed tokenId, address recipient, Listing listing)",
]);

const auctionHistoryType = {
  ListingConfigured: "list",
  ListingCanceled: "cancel",
  AuctionBid: "bid",
  AuctionSettled: "settle",
  BuyNowFulfilled: "buyNow",
} as const;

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
    !!chainRpcUrlKey && !!getConfig()?.rpcUrls?.[chainRpcUrlKey];
  const web3Config = useConfig();
  const { address, chainId: currentChainId } = useAccount();
  const openConnectModal = useConnectModal();
  const [open, setOpen] = useState(false);
  const [bidInput, setBidInput] = useState("");
  const {
    status: txStatus,
    busy: transacting,
    start: startTx,
    reset: resetTx,
  } = useTxStatus();
  const [historyOpen, setHistoryOpen] = useState(false);

  const resolveDurationString = (seconds: number): string => {
    const hours = Math.floor(seconds / 3600);
    if (hours > 48) {
      return `${hours / 24} day`;
    }
    return `${hours} hour`;
  };

  const listingQueryKey = rpcQueryKeys.auction.listing(
    chainId,
    contractAddress,
    tokenId,
    auctionHouseAddress,
  );
  const { data: listing, refetch: refetchListing } = useQuery({
    queryKey: listingQueryKey,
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
        type_: r.type_ as ListingType,
      };

      return l;
    },
  });
  const hasNoListing = !!listing && listing.seller === zeroAddress;
  useSharedRpcPolling(listingQueryKey, refreshInterval, !hasNoListing);

  const { saleState, priceLabel, priceToShow, countdownTimestamp } = useMemo(() => {
    if (!listing || listing.seller === zeroAddress) {
      return {
        saleState: "NA" as const,
        priceLabel: "",
        priceToShow: "",
        countdownTimestamp: null,
      };
    }
    const now = dayjs().unix();
    if (now < listing.openTime) {
      const isBuyNow = listing.type_ === ListingType.BUY_NOW;
      return {
        saleState: "UPCOMING" as const,
        priceLabel: isBuyNow ? "Price" : "Reserve Price",
        priceToShow: formatEther(
          isBuyNow ? listing.buyNowPrice : listing.reservePrice,
        ),
        countdownTimestamp: listing.openTime,
      };
    }
    if (listing.startTime && now > listing.startTime + listing.duration) {
      return {
        saleState: "ENDED" as const,
        priceLabel: "Winning Bid",
        priceToShow: formatEther(listing.highestBid),
        countdownTimestamp: null,
      };
    }
    const hasBid = listing.highestBidder !== zeroAddress;
    const isBuyNow = listing.type_ === ListingType.BUY_NOW;
    return {
      saleState: "LIVE" as const,
      priceLabel: hasBid ? "Current Bid" : isBuyNow ? "Price" : "Reserve Price",
      priceToShow: formatEther(
        hasBid
          ? listing.highestBid
          : isBuyNow
            ? listing.buyNowPrice
            : listing.reservePrice,
      ),
      countdownTimestamp: listing.startTime
        ? listing.startTime + listing.duration
        : null,
    };
  }, [listing]);

  const {
    data: logs,
    error: logsError,
    isFetching: logsLoading,
    refetch: refetchHistory,
  } = useQuery({
    queryKey: rpcQueryKeys.auction.history(
      chainId,
      contractAddress,
      tokenId,
      auctionHouseAddress,
    ),
    queryFn: async () => {
      const client = getPublicClient(web3Config, { chainId });
      if (!client) return [];

      const events = auctionHistoryAbi.filter((item) => item.type === "event");
      const eventSelectors = events.map(
        (event) =>
          encodeEventTopics({ abi: [event], eventName: event.name })[0],
      );
      const nftAddressTopic = encodeAbiParameters(
        [{ type: "address" }],
        [contractAddress as Address],
      );
      const tokenIdTopic = encodeAbiParameters(
        [{ type: "uint256" }],
        [BigInt(tokenId)],
      );
      const rawLogs = await client.request({
        method: "eth_getLogs",
        params: [
          {
            address: auctionHouseAddress as Address,
            topics: [eventSelectors, null, nftAddressTopic, tokenIdTopic],
            fromBlock: "earliest",
            toBlock: "latest",
          },
        ],
      });

      const logs = rawLogs.map((log) => {
        const decoded = decodeEventLog({
          abi: auctionHistoryAbi,
          data: log.data,
          topics: log.topics,
        });
        return {
          type: auctionHistoryType[decoded.eventName],
          data: {
            ...log,
            blockNumber: BigInt(log.blockNumber ?? 0),
            args: decoded.args,
          },
        };
      });

      logs.sort((a, b) => Number(b.data.blockNumber - a.data.blockNumber));

      return logs;
    },
    enabled: hasAuctionHistoryRpc && (historyOpen || hasNoListing),
    staleTime: 60_000,
  });

  const ownerQueryKey = rpcQueryKeys.auction.owner(
    chainId,
    contractAddress,
    tokenId,
  );
  const { data: tokenOwner, refetch: refetchTokenOwner } = useQuery({
    queryKey: ownerQueryKey,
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
    staleTime: Infinity,
  });

  const previousOwnershipSignal = useRef<string | undefined>(undefined);
  const ownershipSignal = listing
    ? `${chainId}:${contractAddress.toLowerCase()}:${tokenId}:${listing.seller}:${listing.id}`
    : undefined;
  useEffect(() => {
    if (!ownershipSignal) return;
    if (previousOwnershipSignal.current === undefined) {
      previousOwnershipSignal.current = ownershipSignal;
      return;
    }
    if (previousOwnershipSignal.current !== ownershipSignal) {
      previousOwnershipSignal.current = ownershipSignal;
      void refetchTokenOwner();
    }
  }, [ownershipSignal, refetchTokenOwner]);

  const nextBidQueryKey = rpcQueryKeys.auction.nextBid(
    chainId,
    contractAddress,
    tokenId,
    auctionHouseAddress,
  );
  const shouldFetchNextBid =
    open && !!listing && listing.highestBidder !== zeroAddress;
  const { data: nextBid } = useQuery({
    queryKey: nextBidQueryKey,
    queryFn: () =>
      readContract(web3Config, {
        address: auctionHouseAddress as Address,
        abi: parseAbi([
          "function getNextBid(address nftAddress, uint256 tokenId) view returns (uint256)",
        ]),
        functionName: "getNextBid",
        args: [contractAddress as Address, BigInt(tokenId)],
        chainId,
      }),
    enabled: shouldFetchNextBid,
  });
  useSharedRpcPolling(nextBidQueryKey, refreshInterval, shouldFetchNextBid);

  const minBid = listing
    ? listing.highestBidder === zeroAddress
      ? listing.reservePrice
      : nextBid ?? null
    : null;

  const bid = useMemo(() => {
    if (!bidInput) return null;
    try {
      return parseEther(bidInput);
    } catch {
      return null;
    }
  }, [bidInput]);

  useEffect(() => {
    if (!open || minBid === null) return;
    setBidInput((currentInput) => {
      try {
        return currentInput && parseEther(currentInput) >= minBid
          ? currentInput
          : formatEther(minBid);
      } catch {
        return currentInput;
      }
    });
  }, [minBid, open]);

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

  async function sendBid() {
    if (!address) return;
    if (!bid) return;

    const tx = startTx("bid");
    try {
      if (currentChainId !== chainId) {
        await switchChain(web3Config, { chainId });
      }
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

      tx.pending();

      const { status } = await waitForTransactionReceipt(web3Config, {
        hash: txHash,
        chainId,
      });

      if (status === "reverted") {
        tx.error("Transaction reverted, please try again");
      } else {
        tx.success("You are the highest bidder!");
        setOpen(false);
        setBidInput("");
        triggerAuctionBidEvent({
          sender: address,
          chainId,
          contractAddress: contractAddress as Address,
          tokenId,
          listing,
        });
        refetchListing();
      }
    } catch (e) {
      tx.error(e);
    }
  }

  async function sendBuyNow() {
    if (!address) return;
    if (!listing) return;

    const tx = startTx("buyNow");
    try {
      if (currentChainId !== chainId) {
        await switchChain(web3Config, { chainId });
      }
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

      tx.pending();

      const { status } = await waitForTransactionReceipt(web3Config, {
        hash: txHash,
        chainId,
      });

      if (status === "reverted") {
        tx.error("Transaction reverted, please try again");
      } else {
        tx.success("You own this piece!");
        setOpen(false);
        triggerBuyNowEvent({
          sender: address,
          chainId,
          contractAddress: contractAddress as Address,
          tokenId,
          listing,
        });
        refetchListing();
        refetchTokenOwner();
        refetchHistory();
      }
    } catch (e) {
      tx.error(e);
    }
  }

  async function sendSettleAuction() {
    if (!address) return;

    const tx = startTx("settle");
    try {
      if (currentChainId !== chainId) {
        await switchChain(web3Config, { chainId });
      }
      const txHash = await writeContract(web3Config, {
        address: auctionHouseAddress as Address,
        abi: parseAbi([
          "function settleAuction(address nftAddress, uint256 tokenId)",
        ]),
        functionName: "settleAuction",
        args: [contractAddress as Address, BigInt(tokenId)],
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
        tx.success("Auction settled!");
        setOpen(false);
        triggerAuctionSettleEvent({
          sender: address,
          chainId,
          contractAddress: contractAddress as Address,
          tokenId,
          listing,
        });
        refetchListing();
        refetchTokenOwner();
        refetchHistory();
      }
    } catch (e) {
      tx.error(e);
    }
  }

  // Whether a bid, buy now, or settle button is showing
  const canTransact =
    !!address &&
    !!listing &&
    (saleState === "LIVE" ||
      (saleState === "ENDED" &&
        (address === listing.highestBidder || address === listing.seller)));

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
                      setBidInput("");
                      resetTx();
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
                    className="relative tl-auction-buy-now-button"
                    variant={
                      listing.type_ === ListingType.BUY_NOW
                        ? "default"
                        : "outline"
                    }
                    disabled={transacting}
                    onClick={sendBuyNow}
                  >
                    <TxButtonLabel status={txStatus} action="buyNow">
                      Buy Now
                      {listing.type_ ===
                        ListingType.RESERVE_AUCTION_PLUS_BUY_NOW &&
                        ` (${formatEther(listing.buyNowPrice)} ETH)`}
                    </TxButtonLabel>
                  </Button>
                )}
              </div>
            )}
            {saleState === "ENDED" &&
              (address === listing.highestBidder ||
                address === listing.seller) && (
                <Button
                  className="relative tl-auction-settle-button"
                  disabled={transacting}
                  onClick={sendSettleAuction}
                >
                  <TxButtonLabel status={txStatus} action="settle">
                    Settle Auction
                  </TxButtonLabel>
                </Button>
              )}
            {/* Reserved whenever there's an action, kept after one so its result stays visible */}
            {(canTransact || txStatus.state !== "idle") && (
              <TxStatusSlot
                status={open ? { state: "idle" } : txStatus}
                className="-mt-2"
              />
            )}
          </>
        ) : ["LIVE", "ENDED"].includes(saleState) ? (
          <Button
            onClick={() => {
              openConnectModal();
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
            href={nftViewUrl({
              chainId,
              contractAddress,
              tokenId,
              viewOnTransient,
            })}
            target="_blank"
            rel="noreferrer noopener"
          >
            <Caption className="hover:underline underline-offset-2 flex gap-x-1 items-center tl-auction-view-on-transient-text">
              View on {marketplaceName(viewOnTransient)}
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
            setOpen(nextOpen);
            if (!nextOpen) {
              setBidInput("");
              // A failed bid's error belongs to the dialog
              if (txStatus.state === "error") resetTx();
            }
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
                    type="text"
                    inputMode="decimal"
                    className="tl-auction-bid-input"
                    placeholder={
                      minBid === null ? "Loading..." : formatEther(minBid)
                    }
                    value={bidInput}
                    onChange={(e) => {
                      if (/^\d*(?:\.\d{0,18})?$/.test(e.target.value)) {
                        setBidInput(e.target.value);
                      }
                    }}
                  />
                  <Paragraph className="absolute right-2 top-1/2 -translate-y-1/2 text-foreground/50">
                    ETH
                  </Paragraph>
                </div>
                <Button
                  className="relative tl-auction-bid-button"
                  disabled={
                    bid === null ||
                    minBid === null ||
                    bid < minBid ||
                    transacting
                  }
                  onClick={sendBid}
                >
                  <TxButtonLabel status={txStatus} action="bid" compact>
                    Bid
                  </TxButtonLabel>
                </Button>
              </div>
              <TxStatusSlot status={txStatus} showBusy className="mt-2" />
              <Caption className="mt-2 tl-auction-min-bid">
                {minBid === null
                  ? "Loading minimum bid..."
                  : `Minimum Bid: ${formatEther(minBid)} ETH`}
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
      </Wrapper>
      {["UPCOMING", "LIVE"].includes(saleState) && countdownTimestamp && (
        <CountdownTimer
          label={
            listing.type_ === ListingType.BUY_NOW
              ? "Sale opens in"
              : `Auction ${saleState === "UPCOMING" ? "opens" : "ends"}`
          }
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
