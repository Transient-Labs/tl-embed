# AGENTS

Guidance for automated changes in this repo.

## About

This repo uses React + Vite to build custom html components for Transient Web3 interactivity than can be embedded into any web page.

## Environment

- Bun + Vite + React 19
- Package manager: **Bun** (do not use `npm`, `yarn`, or `pnpm`; the repo ships a `bun.lock`)
- Install deps: `bun install`
- Dev server: `bun run dev`

## Project structure

- `src/` — All files needed
- `components/` — shared UI components
- `components/ui/` — shadcn/ui components
- `components/mint/` — pieces shared by the mint pages (price block, "Pay on" selector, gift recipient, pending payment notice)
- `hooks/` — shared hooks (`useSharedRpcPolling`, `useCrossChainPayment`)
- `lib/` — config and utilities (`relay.ts` wraps the Relay SDK, `rpcQueryKeys.ts` holds query keys for polled reads)
- `embeds/` — individual components that become custom components

## Styling conventions

- Tailwind v4; prefer inline utility classes.
- Component-specific styles live in the component.
- Global tokens (colors, fonts, radii) live in `src/index.css`.
- Every rendered element gets a `tl-*` override class so embedders can restyle it. Put the `tl-*` class last (after `className` when using `cn()`), and add any new class to the "Custom Class Overrides" list in `README.md`. Remove classes from that list when the element is removed.


## Web3

- Wallet connection uses ConnectKit + Wagmi.
- Configure app name, WalletConnect project ID, chains, and RPC URLs in `components/Web3Provider.tsx`.

### Reading from the blockchain

Use wagmi **action functions** (`readContract`, `readContracts` from `wagmi/actions`) rather than wagmi React hooks. Wrap them in `@tanstack/react-query`'s `useQuery` for caching. For polled reads, use a key from `rpcQueryKeys` and `useSharedRpcPolling` instead of `refetchInterval`. It dedupes polling across embeds and pauses when the embed is off screen or the tab is hidden:

```ts
import { readContract, readContracts } from 'wagmi/actions';
import { useSharedRpcPolling } from '@/hooks/useSharedRpcPolling';
import { rpcQueryKeys } from '@/lib/rpcQueryKeys';

const queryKey = rpcQueryKeys.mint.stack1155(chainId, contractAddress, tokenId, mintContractAddress);
const { data, refetch } = useQuery({
  queryKey,
  queryFn: async () => {
    return await readContracts(web3Config, {
      allowFailure: false,
      contracts: [/* ... */],
    });
  },
});
useSharedRpcPolling(queryKey, refreshInterval);
```

Use `readContracts` (plural) to batch multiple calls in one request. Use `readContract` (singular) for one-off reads.

### Writing to the blockchain

Use `writeContract` and `waitForTransactionReceipt` from `wagmi/actions` — not the `useWriteContract` hook. Writes are plain async functions, not hook-driven.

```ts
import { switchChain, waitForTransactionReceipt, writeContract } from 'wagmi/actions';
import { txToast } from '@/lib/utils';

async function doWrite() {
  // 1. Ensure correct chain
  if (chainId !== appChainId) {
    await switchChain(web3Config, { chainId: appChainId });
  }

  const tx = txToast();
  try {
    // 2. Submit transaction
    const hash = await writeContract(web3Config, { /* ... */ });
    tx.pending();

    // 3. Wait for receipt
    const receipt = await waitForTransactionReceipt(web3Config, { hash, chainId: appChainId });

    if (receipt.status === 'reverted') {
      tx.error('Transaction reverted, please try again');
      return;
    }

    // 4. Handle success (refetch data, update UI, etc.)
    tx.success('Transaction successful!');
  } catch (e) {
    tx.error(e);
  }
}
```

Transaction feedback uses `txToast()` from `lib/utils` (a loading toast that resolves in place to success or error). There is no transaction dialog.

### Cross-chain payments

The mint pages let collectors pay with ETH from another chain via [Relay](https://relay.link). `useCrossChainPayment` handles pay-chain selection, balances, quotes, execution, and tracking pending requests. `lib/relay.ts` wraps the Relay SDK client. Pass the encoded mint calldata and value to the hook, and route the write through `executeCrossChain` when `isCrossChain` is true. Cross-chain is only enabled for paid, ETH-priced drops. A mint can finish after the flow ends (a pending payment), so fire the embed's success event from `onPendingSettled` as well as the normal success path. It passes the paying `sender` and the destination receipt (or null).

### General web3 conventions

- Always pass the shared `web3Config` as the first argument to all wagmi action functions.
- Always pass `chainId` in contract call configs to ensure you're reading/writing on the correct chain.
- Before any write, check that the user's wallet is on the expected chain and call `switchChain` if not.
