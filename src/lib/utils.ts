import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { StackPhase } from "./types";
import { knownPhrases } from "./constants";
import { toast } from "sonner";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function abbreviateAddress(address?: string): string {
  if (!address) return "";
  return `${address.slice(0, 6)}···${address.slice(-4)}`
}

export function isMainnetChain(chainId: number): boolean {
  return [1, 360, 8453, 42161].includes(chainId);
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
    default:
      return "";
  }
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

export function toastError(e: unknown) {
  const message = e instanceof Error ? e.message : String(e);

  if (!knownPhrases.some((phrase) => message.includes(phrase.phrase))) {
    toast.error(message);
  } else {
    knownPhrases.forEach((phrase) => {
      if (message.includes(phrase.phrase) && phrase.message) {
        toast.error(phrase.message);
      }
    });
  }
}
