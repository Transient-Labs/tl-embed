import { isTestnetMode } from "@/lib/constants";
import {
  executeMint,
  getEthUsdPrice,
  getMintQuote,
  getPayChains,
  getRequestOutcome,
  RelayPendingError,
  RelayProgressMessage,
  RelayRequestOutcome,
  relayRequestUrl,
} from "@/lib/relay";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { Address, Hex, TransactionReceipt } from "viem";
import { useAccount, useConfig } from "wagmi";
import {
  getBalance,
  getTransactionReceipt,
  getWalletClient,
  switchChain,
  waitForTransactionReceipt,
} from "wagmi/actions";

export type PendingSettledResult = {
  outcome: RelayRequestOutcome;
  // Wallet that paid, captured when the payment went pending
  sender: Address;
  // Destination chain receipt on success, null if it couldn't be fetched
  receipt: TransactionReceipt | null;
};

export function useCrossChainPayment({
  destinationChainId,
  enabled,
  mintContractAddress,
  calldata,
  value,
  onPendingSettled,
}: {
  destinationChainId: number;
  enabled: boolean;
  mintContractAddress: string;
  calldata: Hex | null;
  value: bigint;
  onPendingSettled?: (result: PendingSettledResult) => void;
}) {
  const web3Config = useConfig();
  const { chains } = web3Config;
  const { address, chainId: currentChainId } = useAccount();
  const [payChainId, setPayChainId] = useState(destinationChainId);
  const isCrossChain = enabled && payChainId !== destinationChainId;

  // A submitted deposit whose outcome is unknown, minting is blocked until it settles
  const [pending, setPending] = useState<{
    requestId: string;
    sender: Address;
  } | null>(null);
  const onPendingSettledRef = useRef(onPendingSettled);
  onPendingSettledRef.current = onPendingSettled;

  const { data: pendingResult } = useQuery({
    queryKey: ["relay", "status", pending?.requestId, destinationChainId],
    queryFn: async () => {
      const result = await getRequestOutcome(pending!.requestId);
      if (!result) return null;

      let receipt: TransactionReceipt | null = null;
      if (result.destinationTxHash) {
        try {
          receipt = await getTransactionReceipt(web3Config, {
            hash: result.destinationTxHash,
            chainId: destinationChainId,
          });
        } catch {
          // settled without a fetchable receipt
        }
      }
      return { outcome: result.outcome, receipt };
    },
    enabled: !!pending,
    refetchInterval: 5_000,
  });

  useEffect(() => {
    if (!pending || !pendingResult) return;
    setPending(null);
    onPendingSettledRef.current?.({ ...pendingResult, sender: pending.sender });
  }, [pending, pendingResult]);

  // Chains the user can pay on
  const { data: payChains } = useQuery({
    queryKey: [
      "relay",
      "payChains",
      isTestnetMode(),
      chains.map((chain) => chain.id),
      destinationChainId,
    ],
    queryFn: () => getPayChains(chains, destinationChainId),
    staleTime: Infinity,
    enabled,
  });

  // ETH balance on each pay chain, informational only and fetched when the chain picker opens
  const [balancesRequested, setBalancesRequested] = useState(false);
  const {
    data: balances,
    dataUpdatedAt: balancesUpdatedAt,
    refetch: refetchBalances,
  } = useQuery({
    queryKey: [
      "relay",
      "balances",
      address?.toLowerCase(),
      payChains?.map((c) => c.id),
    ],
    queryFn: async () => {
      const entries = await Promise.all(
        payChains!.map(async (chain) => {
          try {
            const { value } = await getBalance(web3Config, {
              address: address!,
              chainId: chain.id,
            });
            return [chain.id, value] as const;
          } catch {
            return [chain.id, null] as const;
          }
        }),
      );
      return Object.fromEntries(entries) as Record<number, bigint | null>;
    },
    enabled: enabled && balancesRequested && !!address && !!payChains,
  });

  function loadBalances() {
    if (!balancesRequested) {
      setBalancesRequested(true);
    } else if (Date.now() - balancesUpdatedAt > 30_000) {
      refetchBalances();
    }
  }

  // Quote for display purposes; a fresh quote is always fetched before executing
  const {
    data: quote,
    isLoading: quoteLoading,
    error: quoteError,
  } = useQuery({
    queryKey: [
      "relay",
      "quote",
      payChainId,
      destinationChainId,
      mintContractAddress.toLowerCase(),
      calldata,
      value.toString(),
      address?.toLowerCase(),
    ],
    queryFn: () =>
      getMintQuote({
        chains,
        user: address!,
        originChainId: payChainId,
        destinationChainId,
        to: mintContractAddress as Address,
        data: calldata!,
        value,
      }),
    enabled: isCrossChain && !!address && !!calldata && value > BigInt(0),
    refetchInterval: 30_000,
    retry: false,
  });

  const totalCost = useMemo(() => {
    if (!isCrossChain) return value;
    const amount = quote?.details?.currencyIn?.amount;
    return amount ? BigInt(amount) : null;
  }, [isCrossChain, value, quote]);

  // USD price of ETH
  const { data: ethUsd } = useQuery({
    queryKey: ["relay", "ethUsd"],
    queryFn: getEthUsdPrice,
    refetchInterval: 60_000,
  });

  /**
   * Pay on the origin chain and wait for the mint to land on the destination chain.
   * Returns the destination chain receipt, or null if Relay reported success but the
   * receipt could not be fetched.
   */
  async function executeCrossChain(
    onProgress: (message: RelayProgressMessage) => void,
  ) {
    if (!address) throw new Error("Please connect your wallet");
    if (!calldata) throw new Error("Unable to build the mint transaction");

    if (currentChainId !== payChainId) {
      await switchChain(web3Config, { chainId: payChainId });
    }

    const wallet = await getWalletClient(web3Config, { chainId: payChainId });

    onProgress("Fetching latest quote...");
    const freshQuote = await getMintQuote({
      chains,
      user: address,
      originChainId: payChainId,
      destinationChainId,
      to: mintContractAddress as Address,
      data: calldata,
      value,
      wallet,
    });

    onProgress("Confirm in your wallet");
    let hash: Hex | null;
    try {
      hash = await executeMint({
        chains,
        quote: freshQuote,
        wallet,
        destinationChainId,
        onProgress,
      });
    } catch (e) {
      if (e instanceof RelayPendingError) {
        setPending({ requestId: e.requestId, sender: address });
      }
      throw e;
    }

    if (!hash) return null;
    try {
      return await waitForTransactionReceipt(web3Config, {
        hash,
        chainId: destinationChainId,
      });
    } catch {
      return null;
    }
  }

  return {
    payChains: payChains ?? [],
    balances: balances ?? {},
    loadBalances,
    payChainId,
    setPayChainId,
    isCrossChain,
    quote,
    quoteLoading,
    quoteError: quoteError as Error | null,
    totalCost,
    ethUsd: ethUsd ?? null,
    pendingRequestUrl: pending ? relayRequestUrl(pending.requestId) : null,
    executeCrossChain,
  };
}
