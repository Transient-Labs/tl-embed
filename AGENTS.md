# AGENTS

Guidance for automated changes in this repo.

## About

This repo uses React + Vite to build custom html components for Transient Web3 interactivity than can be embedded into any web page.

## Environment

- Bun + Vite + React 19
- Package manager: **Bun** (do not use `npm`, `yarn`, or `pnpm`; the repo ships a `bun.lock`)
- Install deps: `bun install`
- Dev server: `bun run dev`
- Builds: `bun run build` (web components for the CDN, entry `src/main.tsx`, output `dist/cdn/`; also shipped in the npm package) and `bun run build:lib` (npm package of React components, entry `src/index.ts`, config `vite.lib.config.ts`, output `dist-lib/`)

## Project structure

- `src/` — All files needed
- `components/` — shared UI components
- `components/ui/` — shadcn/ui components
- `components/mint/` — pieces shared by the mint pages (price block, "Pay on" selector, gift recipient, pending payment notice)
- `hooks/` — shared hooks (`useSharedRpcPolling`, `useCrossChainPayment`)
- `lib/` — config and utilities (`relay.ts` wraps the Relay SDK, `rpcQueryKeys.ts` holds query keys for polled reads)
- `embeds/` — individual components that become custom components (and are exported from `src/index.ts` for the npm package)
- `theme.css` — shipped with the npm package: tokens host apps need beyond shadcn's

## Styling conventions

- Tailwind v4; prefer inline utility classes.
- Component-specific styles live in the component.
- Global tokens (colors, fonts, radii) live in `src/index.css`.
- Every rendered element gets a `tl-*` override class so embedders can restyle it. Put the `tl-*` class last (after `className` when using `cn()`), and add any new class to the "Custom Class Overrides" list in `README.md`. Remove classes from that list when the element is removed.


## Web3

- Wallet connection uses ConnectKit + Wagmi when standalone. Configure app name, WalletConnect project ID, chains, and RPC URLs in `components/Web3Provider.tsx`.
- Embeds can also run inside a host app's own `WagmiProvider` (wrapped in `TLProvider`), which is how the npm package is used. `Component` uses the host provider when there is one, otherwise the standalone provider that `main.tsx` registers. ConnectKit is only imported by `Web3Provider` and the `ConnectButton` embed so it stays out of the npm package, and embeds must never import a wagmi config or ConnectKit directly:
  - get the active config with `const web3Config = useConfig()` from `wagmi`
  - open the connect modal with `useConnectModal()` from `components/TLContext` (never ConnectKit's `useModal`)
  - read settings with `getConfig()` / `isTestnetMode()` from `lib/constants` (never `window.tlConfig` at module scope)
- `host.html` (dev only) renders an embed inside a plain wagmi host app for testing host mode.

### Reading from the blockchain

Use wagmi **action functions** (`readContract`, `readContracts` from `wagmi/actions`) rather than wagmi React hooks. Wrap them in `@tanstack/react-query`'s `useQuery` for caching. For polled reads, use a key from `rpcQueryKeys` and `useSharedRpcPolling` instead of `refetchInterval`. It dedupes polling across embeds and pauses when the embed is off screen or the tab is hidden:

```ts
import { useConfig } from 'wagmi';
import { readContract, readContracts } from 'wagmi/actions';
import { useSharedRpcPolling } from '@/hooks/useSharedRpcPolling';
import { rpcQueryKeys } from '@/lib/rpcQueryKeys';

const web3Config = useConfig();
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

```tsx
import { switchChain, waitForTransactionReceipt, writeContract } from 'wagmi/actions';
import { useTxStatus } from '@/hooks/useTxStatus';
import { TxButtonLabel, TxStatusSlot } from '@/components/TxStatus';

const { status: txStatus, busy: transacting, start: startTx } = useTxStatus();

async function doWrite() {
  const tx = startTx(); // pass an action key when an embed has several write buttons
  try {
    // 1. Ensure correct chain (inside the try, so a failed/rejected switch stops here)
    if (currentChainId !== chainId) {
      await switchChain(web3Config, { chainId });
    }

    // 2. Submit transaction
    const hash = await writeContract(web3Config, { /* ... */ });
    tx.pending();

    // 3. Wait for receipt
    const receipt = await waitForTransactionReceipt(web3Config, { hash, chainId });

    if (receipt.status === 'reverted') {
      tx.error('Transaction reverted, please try again');
      return;
    }

    // 4. Handle success (refetch data, update UI, etc.)
    tx.success('Minted successfully!');
  } catch (e) {
    tx.error(e); // a wallet rejection quietly goes back to idle
  }
}

// Render
<Button className="relative ..." disabled={transacting} onClick={doWrite}>
  <TxButtonLabel status={txStatus}>Mint</TxButtonLabel>
</Button>
<TxStatusSlot status={txStatus} fallback={/* disabled-reason caption, if any */} />
```

Transaction feedback is inline and self-evident. Don't use toasts. The repo has no toast library, and there's no transaction dialog.
- Progress (wallet confirmation, pending, Relay steps) shows on the action button via `TxButtonLabel`.
- The result (success or a short error from `errorMessage` in `lib/utils`) shows in `TxStatusSlot` under the button(s).

Avoid layout shifts:
- `TxButtonLabel` overlays the progress on the hidden idle label, so the button never resizes.
- `TxStatusSlot` always reserves its line, and the embed's disabled-reason caption goes in as its `fallback` rather than as an extra line.
- When a button has no room for a status line under it (e.g. the inline SIWE button), use `TxButtonLabel`'s `errorLabel`.
- Reveal dialogs seed fixed-size placeholder cards before fetching metadata.

### Cross-chain payments

The mint pages let collectors pay with ETH from another chain via [Relay](https://relay.link). `useCrossChainPayment` handles pay-chain selection, quotes, execution, and tracking pending requests. `lib/relay.ts` wraps the Relay SDK client. Pass the encoded mint calldata and value to the hook, and route the write through `executeCrossChain` when `isCrossChain` is true. Cross-chain is only enabled for paid, ETH-priced drops. A mint can finish after the flow ends (a pending payment), so fire the embed's success event from `onPendingSettled` as well as the normal success path. It passes the paying `sender` and the destination receipt (or null).

### General web3 conventions

- Always pass the active `web3Config` (from `useConfig()`) as the first argument to all wagmi action functions.
- Always pass `chainId` in contract call configs to ensure you're reading/writing on the correct chain.
- Before any write, check that the user's wallet is on the expected chain and call `switchChain` if not.
