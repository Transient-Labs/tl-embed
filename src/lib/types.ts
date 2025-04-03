export interface RpcUrls {
  ethereum?: string;
  shape?: string;
  base?: string;
  arbitrum?: string;
}

export interface TLConfig {
  mode?: "dark" | "light";
  appName?: string;
  appDescription?: string;
  walletConnectProjectId?: string;
  rpcUrls?: RpcUrls;
}

export type Address = `0x${string}`;

export enum ListingType {
  NOT_CONFIGURED = 0,
  SCHEDULED_AUCTION = 1,
  RESERVE_AUCTION = 2,
  RESERVE_AUCTION_PLUS_BUY_NOW = 3,
  BUY_NOW = 4,
}

export interface Listing {
  type_: ListingType;
  zeroProtocolFee: boolean;
  seller: Address;
  payoutReceiver: Address;
  currencyAddress: Address;
  openTime: number;
  reservePrice: bigint;
  buyNowPrice: bigint;
  startTime: number;
  duration: number;
  recipient: Address;
  highestBidder: Address;
  highestBid: bigint;
  id: bigint;
}