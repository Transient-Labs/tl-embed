import { Address, createPublicClient, http, PublicClient } from "viem";
import { mainnet } from "viem/chains";
import { normalize } from "viem/ens";
import { Config } from "wagmi";
import { getEnsAddress } from "wagmi/actions";
import { getRpcUrl } from "./rpcUrls";

// Mainnet client for when the active wagmi config has no mainnet (testnet mode, or a
// host app without it). ENS names always resolve on Ethereum mainnet.
let fallbackClient: PublicClient | undefined;

function getFallbackClient() {
  if (!fallbackClient) {
    fallbackClient = createPublicClient({
      chain: mainnet,
      transport: http(getRpcUrl(mainnet.id)),
    });
  }
  return fallbackClient;
}

/**
 * The normalized ENS name if `input` looks like one (e.g. "vitalik.eth"), otherwise null.
 */
export function toEnsName(input: string): string | null {
  if (!input.includes(".") || input.startsWith("0x")) return null;
  try {
    const name = normalize(input);
    // Needs a label on both sides of a dot
    return /^[^.]+(\.[^.]+)+$/.test(name) ? name : null;
  } catch {
    return null;
  }
}

/**
 * Resolve an ENS name to an address on Ethereum mainnet, null if it has none.
 */
export async function resolveEnsName(
  web3Config: Config,
  name: string,
): Promise<Address | null> {
  if (web3Config.chains.some((chain) => chain.id === mainnet.id)) {
    return await getEnsAddress(web3Config, { name, chainId: mainnet.id });
  }
  return await getFallbackClient().getEnsAddress({ name });
}
