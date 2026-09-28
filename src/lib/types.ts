export interface RpcUrls {
  ethereum?: string;
  shape?: string;
  base?: string;
  arbitrum?: string;
  sepolia?: string;
  baseSepolia?: string;
  arbitrumSepolia?: string;
  shapeSepolia?: string;
  robinhood?: string;
  robinhoodTestnet?: string;
}

export interface TLConfig {
  mode?: "dark" | "light";
  appName?: string;
  appDescription?: string;
  walletConnectProjectId?: string;
  rpcUrls?: RpcUrls;
  testnet?: boolean;
}

export type Address = `0x${string}`;

export type WalletStatusValue =
  | "connected"
  | "connecting"
  | "reconnecting"
  | "disconnected";

export interface WalletStatus {
  status: WalletStatusValue;
  isConnected: boolean;
  address?: Address;
  chainId?: number;
}

declare global {
  interface Window {
    tlConfig?: TLConfig;
    tlWallet?: WalletStatus;
  }
}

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

export enum StackType {
  NOT_CONFIGURED = 0,
  REGULAR = 1,
  VELOCITY = 2
}

export enum StackPhase {
  NOT_CONFIGURED = 0,
  UPCOMING = 1,
  PRESALE = 2,
  PUBLIC_SALE = 3,
  ENDED = 4,
}

export interface Stack {
  dropType: StackType;
  payoutReceiver: Address;
  initialSupply: bigint;
  supply: bigint;
  allowance: bigint;
  currencyAddress: Address;
  startTime: number;
  presaleDuration: number;
  presaleCost: bigint;
  presaleMerkleRoot: `0x${string}`;
  publicDuration: number;
  publicCost: bigint;
  decayRate: bigint;
  baseUri: string;
}

export interface AllowlistInfo {
  onAllowlist: boolean;
  proof: string[];
  numCanMint: bigint;
}
