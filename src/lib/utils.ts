import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { StackPhase } from "./types";
import { isTestnetMode, knownPhrases } from "./constants";
import { formatEther } from "viem";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function abbreviateAddress(address?: string): string {
  if (!address) return "";
  return `${address.slice(0, 6)}···${address.slice(-4)}`
}

export function isMainnetChain(chainId: number): boolean {
  return [1, 360, 8453, 42161, 4663].includes(chainId);
}

export function chainIdToName(chainId: number): string {
  switch (chainId) {
    case 1:
      return "ethereum";
    case 11155111:
      return "sepolia";
    case 360:
      return "shape";
    case 11011:
      return "shape-sepolia";
    case 8453:
      return "base";
    case 84532:
      return "base-sepolia";
    case 42161:
      return "arbitrum";
    case 421614:
      return "arbitrum-sepolia";
    case 4663:
      return "robinhood";
    case 46630:
      return "robinhood-testnet";
    default:
      return "unknown";
  }
}

export function chainIdToBlockExplorer(chainId: number): string {
  switch (chainId) {
    case 1:
      return "https://etherscan.io";
    case 11155111:
      return "https://sepolia.etherscan.io";
    case 360:
      return "https://shapescan.xyz";
    case 11011:
      return "https://sepolia.shapescan.xyz";
    case 8453:
      return "https://basescan.org";
    case 84532:
      return "https://sepolia.basescan.org";
    case 42161:
      return "https://arbiscan.io";
    case 421614:
      return "https://sepolia.arbiscan.io";
    case 4663:
      return "https://robin.etherscan.io";
    case 46630:
      return "https://explorer.testnet.chain.robinhood.com";
    default:
      return "";
  }
}

export function getTransientOrigin(): string {
  return isTestnetMode() ? "https://dev.transient.xyz" : "https://transient.xyz";
}

export function transientMintUrl(slug: string): string {
  return `${getTransientOrigin()}/mint/${slug}`;
}

export function transientNftUrl(
  chainId: number,
  contractAddress: string,
  tokenId?: string | number | bigint,
): string {
  const collectionUrl = `${getTransientOrigin()}/nfts/${chainIdToName(
    chainId,
  )}/${contractAddress}`;

  return tokenId === undefined ? collectionUrl : `${collectionUrl}/${tokenId}`;
}

export function openSeaAssetUrl(
  chainId: number,
  contractAddress: string,
  tokenId?: string | number | bigint,
): string {
  const collectionUrl = `https://opensea.io/assets/${chainIdToName(
    chainId,
  )}/${contractAddress}`;

  return tokenId === undefined ? collectionUrl : `${collectionUrl}/${tokenId}`;
}

export function openSeaItemUrl(
  chainId: number,
  contractAddress: string,
  tokenId: string | number | bigint,
): string {
  return `https://opensea.io/item/${chainIdToName(
    chainId,
  )}/${contractAddress}/${tokenId}`;
}

export function nftViewUrl({
  chainId,
  contractAddress,
  tokenId,
  viewOnTransient = false,
  openSeaRoute = "assets",
}: {
  chainId: number;
  contractAddress: string;
  tokenId?: string | number | bigint;
  viewOnTransient?: boolean;
  openSeaRoute?: "assets" | "item";
}): string {
  if (isTestnetMode() || viewOnTransient) {
    return transientNftUrl(chainId, contractAddress, tokenId);
  }

  return openSeaRoute === "item" && tokenId !== undefined
    ? openSeaItemUrl(chainId, contractAddress, tokenId)
    : openSeaAssetUrl(chainId, contractAddress, tokenId);
}

export function marketplaceName(viewOnTransient = false): "Transient" | "OpenSea" {
  return isTestnetMode() || viewOnTransient ? "Transient" : "OpenSea";
}

export function mintPageViewUrl({
  chainId,
  contractAddress,
  slug,
  viewOnTransient = false,
}: {
  chainId: number;
  contractAddress: string;
  slug?: string;
  viewOnTransient?: boolean;
}): string {
  if ((isTestnetMode() || viewOnTransient) && slug) {
    return transientMintUrl(slug);
  }

  return nftViewUrl({ chainId, contractAddress, viewOnTransient });
}

export function mintPhaseToText(phase: StackPhase): string {
  switch (phase) {
    case StackPhase.NOT_CONFIGURED:
      return ""
    case StackPhase.UPCOMING:
      return "Upcoming"
    case StackPhase.PRESALE:
      return "Presale"
    case StackPhase.PUBLIC_SALE:
      return "Sale"
    case StackPhase.ENDED:
      return "Ended"
  }
}

export function uriToUrl(uri: string): string {
  if (uri.startsWith("ipfs://")) {
    return uri.replace("ipfs://", "https://ipfs.transientusercontent.xyz/ipfs/")
  } else if (uri.startsWith("https://ipfs.io/")) {
    return uri.replace("https://ipfs.io/", "https://ipfs.transientusercontent.xyz/")
  } else if (uri.startsWith("ar://")) {
    return uri.replace("ar://", "https://arweave.net/")
  } else {
    return uri
  }
}

/**
 * A short, user-facing message for a failed transaction or signature, or null when
 * the user rejected it in their wallet (nothing to show).
 */
export function errorMessage(e: unknown): string | null {
  const message = e instanceof Error ? e.message : String(e);
  const matchingPhrase = knownPhrases.find((phrase) =>
    message.includes(phrase.phrase),
  );
  if (matchingPhrase) return matchingPhrase.message || null;

  // viem errors carry a one-line summary, the full message includes request details
  const shortMessage = (e as { shortMessage?: unknown })?.shortMessage;
  if (typeof shortMessage === "string" && shortMessage) return shortMessage;

  return message || "Something went wrong, please try again";
}

export function formatEthDisplay(value: bigint, maxDecimals = 5) {
  return Number(formatEther(value)).toLocaleString("en-US", {
    maximumFractionDigits: maxDecimals,
  });
}

export function formatUsd(value: number) {
  return value.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
  });
}
