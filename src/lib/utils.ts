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

export function chainIdToName(chainId: number): string {
  switch (chainId) {
    case 1:
      return "ethereum";
    case 360:
      return "shape";
    case 8453:
      return "base";
    case 42161:
      return "arbitrum";
    default:
      return "unknown";
  }
}

export function chainIdToBlockExplorer(chainId: number): string {
  switch (chainId) {
    case 1:
      return "https://etherscan.io";
    case 360:
      return "https://shapescan.xyz";
    case 8453:
      return "https://basescan.org";
    case 42161:
      return "https://arbiscan.io";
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
  } else {
    return uri
  }
}

export function toastError(e: any) {
  // @ts-ignore
  if (!knownPhrases.some((phrase) => e.message.includes(phrase.phrase))) {
    // @ts-ignore
    toast.error(e.message);
  } else {
    knownPhrases.forEach((phrase) => {
      // @ts-ignore
      if (e.message.includes(phrase.phrase) && phrase.message) {
        toast.error(phrase.message);
      }
    });
  }
}