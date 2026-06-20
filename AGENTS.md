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
- `lib/` — config and utilities
- `embeds/` — individual components that become custom components

## Styling conventions

- Tailwind v4; prefer inline utility classes.
- Component-specific styles live in the component.
- Global tokens (colors, fonts, radii) live in `src/index.css`.


## Web3

- Wallet connection uses RainbowKit + Wagmi.
- Configure app name, WalletConnect project ID, and chains in `components/Web3Provider.tsx`.

### Reading from the blockchain

Use wagmi **action functions** (`readContract`, `readContracts` from `wagmi/actions`) rather than wagmi React hooks. Wrap them in `@tanstack/react-query`'s `useQuery` for caching and polling:

```ts
import { readContract, readContracts } from 'wagmi/actions';

const { data, refetch } = useQuery({
  queryKey: ['unique-key', address],
  queryFn: async () => {
    return await readContracts(web3Config, {
      allowFailure: false,
      contracts: [/* ... */],
    });
  },
  refetchInterval: 4_000,
});
```

Use `readContracts` (plural) to batch multiple calls in one request. Use `readContract` (singular) for one-off reads.

### Writing to the blockchain

Use `writeContract` and `waitForTransactionReceipt` from `wagmi/actions` — not the `useWriteContract` hook. Writes are plain async functions, not hook-driven.

```ts
import { switchChain, waitForTransactionReceipt, writeContract } from 'wagmi/actions';

async function doWrite() {
  // 1. Ensure correct chain
  if (chainId !== appChainId) {
    await switchChain(web3Config, { chainId: appChainId });
  }

  // 2. Submit transaction
  const hash = await writeContract(web3Config, { /* ... */ });

  // 3. Wait for receipt
  const receipt = await waitForTransactionReceipt(web3Config, { hash, chainId: appChainId });

  if (receipt.status === 'reverted') {
    throw new Error('Transaction reverted.');
  }

  // 4. Handle success (refetch data, update UI, etc.)
}
```

### General web3 conventions

- Always pass the shared `web3Config` as the first argument to all wagmi action functions.
- Always pass `chainId` in contract call configs to ensure you're reading/writing on the correct chain.
- Before any write, check that the user's wallet is on the expected chain and call `switchChain` if not.
