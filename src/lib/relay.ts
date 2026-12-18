import { isTestnetMode } from "@/lib/constants";
import { getRpcUrl } from "@/lib/rpcUrls";
import {
  convertViemChainToRelayChain,
  createClient,
  getClient,
  MAINNET_RELAY_API,
  MAINNET_RELAY_WS,
  TESTNET_RELAY_WS,
  type Execute,
  type ProgressData,
  type Quote,
  type RelayAPIChain,
} from "@relayprotocol/relay-sdk";
import { Address, Chain, Hex, WalletClient, zeroAddress } from "viem";

export type PayChain = {
  id: number;
  name: string;
  iconUrl?: string;
};

export type RelayProgressMessage = string;

export type RelayRequestOutcome = "success" | "refund" | "failure";

export type RelayRequestResult = {
  outcome: RelayRequestOutcome;
  // Destination chain transaction hash, only set on success
  destinationTxHash: Hex | null;
};

/**
 * Thrown when the origin deposit was submitted but the mint could not be confirmed
 * (timeout, RPC error, or a non-terminal failure). The request may still fill or refund.
 */
export class RelayPendingError extends Error {
  requestId: string;

  constructor(requestId: string) {
    super("Your payment was sent but the mint hasn't confirmed yet");
    this.name = "RelayPendingError";
    this.requestId = requestId;
  }
}

/**
 * Transient's Relay proxy, needed for relay-authenticated calls like quote/v3.
 */
function relayApiUrl() {
  return isTestnetMode()
    ? "https://api-dev.transient.xyz/v1/relay"
    : "https://api.transient.xyz/v1/relay";
}

let relayClientKey: string | undefined;

/**
 * The Relay SDK keeps one global client. Create it on first use from the active wagmi
 * config's chains, and again if the chains or network change.
 */
function relayClient(chains: readonly Chain[]) {
  const key = `${isTestnetMode()}:${chains.map((chain) => chain.id).join(",")}`;
  if (key !== relayClientKey) {
    createClient({
      source: "transient.xyz",
      baseApiUrl: relayApiUrl(),
      // Override the viem chain's default RPC so the SDK never falls back to viem's
      // public defaults (e.g. eth.merkle.io) when it creates its own clients
      chains: chains.map((chain) =>
        convertViemChainToRelayChain({
          ...chain,
          rpcUrls: {
            default: {
              http: [getRpcUrl(chain.id) ?? chain.rpcUrls.default.http[0]],
            },
          },
        }),
      ),
      pollingInterval: 3_000,
      maxPollingAttemptsBeforeTimeout: 300, // ~10 minutes
      // Execution status streams straight from Relay's websocket instead of polling
      // through the proxy; polling is only the SDK's fallback. The url must be set for
      // testnet, since the SDK defaults to the mainnet socket.
      websocket: {
        enabled: true,
        url: isTestnetMode() ? TESTNET_RELAY_WS : MAINNET_RELAY_WS,
      },
    });
    relayClientKey = key;
  }
  return getClient();
}



/**
 * Chains the user can pay on: the intersection of the wagmi config chains and the
 * chains Relay currently accepts deposits on. The destination chain is always included
 * so same-chain mints work regardless of Relay's status.
 */
export async function getPayChains(
  chains: readonly Chain[],
  destinationChainId: number,
) {
  // NOTE: fetched directly instead of via the SDK's chain-utils, which bundles every viem chain
  let relayChains: Partial<RelayAPIChain>[] = [];
  try {
    const r = await fetch(`${relayApiUrl()}/chains`);
    if (r.ok) {
      const data: { chains?: Partial<RelayAPIChain>[] } = await r.json();
      relayChains = data.chains ?? [];
    }
  } catch {
    // fall back to only the destination chain
  }

  const payChains: PayChain[] = [];
  for (const chain of chains) {
    const relayChain = relayChains.find((c) => c.id === chain.id);
    const isDestination = chain.id === destinationChainId;
    const relayEnabled =
      relayChain && relayChain.depositEnabled && !relayChain.disabled;

    if (isDestination || relayEnabled) {
      payChains.push({
        id: chain.id,
        name: relayChain?.displayName || chain.name,
        iconUrl: relayChain?.iconUrl || chainIconUrl(chain.id),
      });
    }
  }

  return payChains;
}

/**
 * Quote a cross-chain call that pays `value` native ETH into `to` with `data` on the
 * destination chain, paid for with native ETH on the origin chain.
 */
export async function getMintQuote({
  chains,
  user,
  originChainId,
  destinationChainId,
  to,
  data,
  value,
  wallet,
}: {
  chains: readonly Chain[];
  user: Address;
  originChainId: number;
  destinationChainId: number;
  to: Address;
  data: Hex;
  value: bigint;
  wallet?: WalletClient;
}) {
  try {
    return await relayClient(chains).actions.getQuote({
      chainId: originChainId,
      toChainId: destinationChainId,
      currency: zeroAddress,
      toCurrency: zeroAddress,
      amount: value.toString(),
      tradeType: "EXACT_OUTPUT",
      user,
      recipient: user,
      wallet,
      txs: [{ to, value: value.toString(), data }],
      options: { refundTo: user },
    });
  } catch (e) {
    throw new Error(relayErrorMessage(e));
  }
}

/**
 * Execute a quote and return the destination chain transaction hash, or null if Relay
 * reported success but the destination hash could not be found.
 */
export async function executeMint({
  chains,
  quote,
  wallet,
  destinationChainId,
  onProgress,
}: {
  chains: readonly Chain[];
  quote: Quote;
  wallet: WalletClient;
  destinationChainId: number;
  onProgress?: (message: RelayProgressMessage) => void;
}) {
  const originName = chainName(
    chains,
    quote.details?.currencyIn?.currency?.chainId,
  );
  const destinationName = chainName(chains, destinationChainId);

  // Set once the origin deposit is submitted, after that a retry could pay twice
  let depositRequestId: string | undefined;

  let result: Execute;
  try {
    const res = await relayClient(chains).actions.execute({
      quote,
      wallet,
      onProgress: ({ currentStep, currentStepItem }: ProgressData) => {
        if (!currentStep || !currentStepItem) return;
        const sent = !!currentStepItem.txHashes?.length;
        if (currentStep.requestId && sent) {
          depositRequestId = currentStep.requestId;
        }
        // Based on what has happened, not Relay's progressState: "confirming" is set while
        // the wallet prompt is open and "validating" as soon as the deposit is sent
        const { checkStatus, progressState } = currentStepItem;
        if (checkStatus === "pending" || checkStatus === "submitted") {
          // Relay has seen the deposit and is running the mint on the destination chain
          onProgress?.(`Minting on ${destinationName}...`);
        } else if (sent) {
          onProgress?.(`Depositing on ${originName}...`);
        } else if (progressState === "confirming" || progressState === "signing") {
          onProgress?.("Confirm in your wallet");
        }
      },
    });
    result = res.data;
  } catch (e) {
    const message = relayErrorMessage(e);
    if (message.includes("Refunded")) {
      throw new Error(
        `Mint failed on ${destinationName}, your ETH has been refunded`,
      );
    }
    if (depositRequestId) {
      throw new RelayPendingError(depositRequestId);
    }
    throw new Error(message);
  }

  const destinationTxHash = result.steps
    .flatMap((step) => step.items)
    .flatMap((item) => [
      ...(item.txHashes ?? []),
      ...(item.internalTxHashes ?? []),
    ])
    .find((tx) => tx.chainId === destinationChainId)?.txHash;

  return (destinationTxHash as Hex | undefined) ?? null;
}

/**
 * Terminal outcome of a Relay request, or null while it is still in flight.
 * A failure is only terminal once the refund has also failed, otherwise a refund may follow.
 */
export async function getRequestOutcome(
  requestId: string,
): Promise<RelayRequestResult | null> {
  const r = await fetch(
    `${relayApiUrl()}/intents/status/v3?requestId=${requestId}`,
  );
  if (!r.ok) return null;
  const data: {
    status?: string;
    refundFailReason?: string | null;
    txHashes?: string[];
  } = await r.json();
  if (data.status === "success") {
    return {
      outcome: "success",
      destinationTxHash: (data.txHashes?.[0] as Hex | undefined) ?? null,
    };
  }
  if (data.status === "refund") {
    return { outcome: "refund", destinationTxHash: null };
  }
  if (data.status === "failure" && data.refundFailReason) {
    return { outcome: "failure", destinationTxHash: null };
  }
  return null;
}

/**
 * Chain icon hosted by Relay, available without fetching Relay's chain list.
 */
export function chainIconUrl(chainId: number) {
  return `https://assets.relay.link/icons/${chainId}/light.png`;
}

export function relayRequestUrl(requestId: string) {
  return `${isTestnetMode() ? "https://testnets.relay.link" : "https://relay.link"}/transaction/${requestId}`;
}

/**
 * USD price of ETH (always read from mainnet, testnet prices are meaningless).
 * Fetched from Relay directly, the proxy doesn't expose this endpoint.
 */
export async function getEthUsdPrice() {
  const r = await fetch(
    `${MAINNET_RELAY_API}/currencies/token/price?address=${zeroAddress}&chainId=1`,
  );
  if (!r.ok) return null;
  const data: { price?: number } = await r.json();
  return typeof data.price === "number" ? data.price : null;
}

function chainName(chains: readonly Chain[], chainId?: number) {
  return (
    chains.find((chain) => chain.id === chainId)?.name ||
    "origin chain"
  );
}

function relayErrorMessage(e: unknown): string {
  const err = e as {
    response?: { data?: { message?: string } };
    message?: string;
  };
  if (err?.response?.data?.message) return err.response.data.message;
  if (err?.message) return err.message;
  if (typeof e === "string") return e;
  return "Something went wrong with the cross-chain payment";
}
