import {
  mainnet,
  base,
  arbitrum,
  shape,
  sepolia,
  baseSepolia,
  arbitrumSepolia,
  shapeSepolia,
  robinhood,
  robinhoodTestnet,
} from "wagmi/chains";
import { getConfig } from "@/lib/constants";
import { RpcUrls } from "@/lib/types";

// Public fallback RPC URL for each chain
const defaultRpcUrls: Record<number, string> = {
  [mainnet.id]: "https://ethereum-rpc.publicnode.com",
  [sepolia.id]: "https://ethereum-sepolia-rpc.publicnode.com",
  [shape.id]: "https://mainnet.shape.network",
  [shapeSepolia.id]: "https://sepolia.shape.network",
  [base.id]: "https://base-rpc.publicnode.com",
  [baseSepolia.id]: "https://base-sepolia-rpc.publicnode.com",
  [arbitrum.id]: "https://arbitrum-one-rpc.publicnode.com",
  [arbitrumSepolia.id]: "https://arbitrum-sepolia-rpc.publicnode.com",
  [robinhood.id]: "https://robinhood-rpc.publicnode.com",
  [robinhoodTestnet.id]: "https://robinhood-sepolia-rpc.publicnode.com",
};

const rpcUrlKeys: Record<number, keyof RpcUrls> = {
  [mainnet.id]: "ethereum",
  [sepolia.id]: "sepolia",
  [shape.id]: "shape",
  [shapeSepolia.id]: "shapeSepolia",
  [base.id]: "base",
  [baseSepolia.id]: "baseSepolia",
  [arbitrum.id]: "arbitrum",
  [arbitrumSepolia.id]: "arbitrumSepolia",
  [robinhood.id]: "robinhood",
  [robinhoodTestnet.id]: "robinhoodTestnet",
};

// RPC URL for a chain, preferring the one set in the config
export function getRpcUrl(chainId: number): string | undefined {
  const key = rpcUrlKeys[chainId];
  return (key && getConfig()?.rpcUrls?.[key]) || defaultRpcUrls[chainId];
}
