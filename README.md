# Transient Embeds

Drop-in Web3 building blocks for any website.

These are small, ready-made HTML elements (web components) that add blockchain
features — connecting a wallet, running an auction, minting an NFT, redeeming
tokens — to any web page. You add two lines to your page's `<head>`, then place
the elements you want in the page like regular HTML tags. No React or build step
required: they work in plain HTML and inside any framework (React, Vue, Svelte,
WordPress, Webflow, etc.).

## What's included

| Element | What it does |
| --- | --- |
| `<tl-connect-button>` | A "Connect Wallet" button. |
| `<tl-siwe-button>` | "Sign in with Ethereum" — proves a user owns their wallet. |
| `<tl-auction>` | A live NFT auction (bid, buy now, settle). |
| `<tl-mint-page-721>` | A mint page for a 1-of-1 / ERC-721 NFT collection. |
| `<tl-mint-page-1155>` | A mint page for an edition / ERC-1155 token. |
| `<tl-snr-erc1155tl-raffle>` | "Send and receive" raffle: send tokens in, get a raffle entry. |
| `<tl-snr-erc1155tl>` | Send tokens in, receive a fixed ERC-1155 token back. |
| `<tl-snr-erc721tl>` | Send tokens in, receive a freshly minted ERC-721 NFT back (with a reveal). |
| `<tl-snr-currency>` | Send currency in, redeem according to the contract's rules. |

## Usage

Use in any webpage!

### 1. Configure and load (in the `<head>`)

`window.tlConfig` is optional — every field has a sensible default — but setting
`appName` and a `walletConnectProjectId` is recommended for a polished wallet
flow.
```html
<head>
  <script>
    window.tlConfig = {
      mode: "light",                          // "light" or "dark"
      appName: "My Cool App",                 // shown in the wallet connect dialog
      appDescription: "My cool app's description",
      walletConnectProjectId: "wallet-connect-id",
      testnet: false,                         // set true to use test networks (Sepolia, etc.)

      // Optional: override the default RPC URL per chain. Any you leave out use
      // the public default shown below. Testnet keys are only used when testnet: true.
      rpcUrls: {
        // Mainnets
        ethereum: "",       // defaults to https://ethereum-rpc.publicnode.com
        shape: "",          // defaults to https://mainnet.shape.network
        base: "",           // defaults to https://base-rpc.publicnode.com
        arbitrum: "",       // defaults to https://arbitrum-one-rpc.publicnode.com
        robinhood: "",      // defaults to https://robinhood-rpc.publicnode.com
        // Testnets (used when testnet: true)
        sepolia: "",        // defaults to https://ethereum-sepolia-rpc.publicnode.com
        shapeSepolia: "",   // defaults to https://sepolia.shape.network
        baseSepolia: "",    // defaults to https://base-sepolia-rpc.publicnode.com
        arbitrumSepolia: "", // defaults to https://arbitrum-sepolia-rpc.publicnode.com
        robinhoodTestnet: "" // defaults to https://robinhood-sepolia-rpc.publicnode.com
      }
    }
  </script>
  <script type="module" src="https://cdn.jsdelivr.net/npm/@transientlabs/tl-embeds@[version]/dist/cdn/index.js"></script>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@transientlabs/tl-embeds@[version]/dist/cdn/index.css">
</head>
```

Replace `[version]` with an exact version, e.g. `1.15.0` (see
[npm](https://www.npmjs.com/package/@transientlabs/tl-embeds) for the latest).
Pin it rather than using a range like `@1`: a range picks up new releases on its
own, while a pinned version never changes, so it is also safe to use with
[Subresource Integrity](https://developer.mozilla.org/en-US/docs/Web/Security/Subresource_Integrity).

The bundle ships in the npm package (`dist/cdn/`), so any npm CDN can serve it
(jsDelivr above, or `https://unpkg.com/@transientlabs/tl-embeds@[version]/dist/cdn/index.js`),
or you can copy those files to your own host. Versions up to 1.14.1 also remain
at `https://cdn.transientlabs.xyz/embeds/v[version]/index.js`.

### 2. Add the elements you want (in the `<body>`)

Each element is configured with HTML attributes (`chain-id`, `contract-address`,
etc.). Use only the elements you need — you don't have to include all of them.

```html
<body>
  <style>
    /* add any style overrides here*/
  </style>
  <!-- Omit any of the components you don't need below -->
  <tl-connect-button variant="default"></tl-connect-button>

  <tl-siwe-button chain-id="1" site-name="My Site name" terms-url="https://my-site.com/terms"></tl-siwe-button>

  <tl-auction chain-id="1" contract-address="0x2b4b2d47c8db371b006e3df14245c12193a185dc" token-id="1"
    auction-house-address="0x6f66b95a0c512f3497fb46660e0bc3b94b989f8d" refresh-interval="10000"></tl-auction>

  <tl-mint-page-721 chain-id="1" contract-address="0xb38bd444399cd76c3f91aa2455052834e3451911"
    mint-contract-address="0x384092784cfaa91efaa77870c04d958e20840242"
    allowlist-url="https://dv0xp0uwyoh8r.cloudfront.net/stacks/c8aeee8f-7d14-4403-a8b2-fe06f97a79cc/allowlist"
    slug="shape-study" refresh-interval="10000"></tl-mint-page-721>

  <tl-mint-page-1155 chain-id="1" contract-address="0xb38bd444399cd76c3f91aa2455052834e3451911" token-id="1"
    mint-contract-address="0x32953d7ae37b05075b88c34e800ae80c1cb1b794"
    allowlist-url="https://dv0xp0uwyoh8r.cloudfront.net/stacks/c8aeee8f-7d14-4403-a8b2-fe06f97a79cc/allowlist"
    slug="shape-study" refresh-interval="10000"></tl-mint-page-1155>

  <tl-snr-erc1155tl-raffle chain-id="1" raffle-contract-address="0xE9D8123BF045158B2b7608Cc48A4562770246902"
    refresh-interval="5000"></tl-snr-erc1155tl-raffle>

  <tl-snr-erc1155tl chain-id="1" contract-address="0x98d90d88632fEB8b6fF509c5bE4c598174Cd2A14"
    input-contract-address="0xa9e448617188458ff7e2e9ef31596494f7a8ac68" input-token-id="1"
    refresh-interval="5000"></tl-snr-erc1155tl>

  <tl-snr-erc721tl chain-id="1" contract-address="0x98d90d88632fEB8b6fF509c5bE4c598174Cd2A14"
    input-contract-address="0xa9e448617188458ff7e2e9ef31596494f7a8ac68" input-token-id="1"
    refresh-interval="5000"></tl-snr-erc721tl>

  <tl-snr-currency chain-id="1" contract-address="0xe08B3174D495E04491f9Dd8Ae3d684564A95710C"
    refresh-interval="5000"></tl-snr-currency>
</body>
```

## Using in a React app with its own wagmi

If your app already has its own wagmi setup (Next.js, Vite, etc.), install the
package and render the React components inside your `WagmiProvider` instead of
loading the web components. They use your wagmi config, so wallet state is shared
with the rest of your app and your own connect button. ConnectKit is not included.

```sh
bun add @transientlabs/tl-embeds
```

Peer dependencies: `react` 19, `wagmi` 2, `viem` 2 and `@tanstack/react-query` 5.

A new version, including the web component bundle, is staged on npm when a GitHub
release tagged `v<version>` is published, and goes live once a maintainer approves
it (`npm stage list`, then `npm stage approve <stage-id>`).

```tsx
"use client";
import { MintPage721, TLProvider } from "@transientlabs/tl-embeds";

// Inside your app's WagmiProvider + QueryClientProvider
<TLProvider
  config={{ testnet: false }}           // only `testnet` and `rpcUrls` apply here
  onConnectWallet={openConnectModal}    // opens your app's connect modal
>
  <MintPage721
    chainId={8453}
    contractAddress="0x..."
    mintContractAddress="0x..."
    allowlistUrl=""
    slug=""
    refreshInterval={10000}
  />
</TLProvider>
```

- Your wagmi config must include the chain the component is on. For cross-chain
  minting, the "Pay on" options are your config's chains that Relay supports.
- Props are the camelCase versions of the inputs below.
- `<tl-connect-button>` has no React equivalent here, use your app's own connect button.

**Styling (Tailwind v4 + shadcn/ui).** The package ships no compiled CSS. The
components use your shadcn theme tokens (`--primary`, `--border`, `--radius`, ...),
so they match your app automatically. Add this to your global CSS after
`@import "tailwindcss";`:

```css
@import "@transientlabs/tl-embeds/theme.css";                 /* the few tokens shadcn doesn't define */
@source "../node_modules/@transientlabs/tl-embeds/dist-lib";  /* path from this CSS file to the package */
```

The `tl-*` override classes below work the same way.

## Component Inputs

Use kebab-case attributes in HTML. For example, the React prop `chainId` is the
HTML attribute `chain-id`, and `contractAddress` is `contract-address`.

Boolean attributes should be set explicitly, for example
`view-on-transient="false"`. Number inputs are parsed from their attribute
values.

### `<tl-connect-button>`

| Attribute | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `variant` | string | No | `default` | Button style variant: `default`, `destructive`, `outline`, `secondary`, `ghost`, or `link`. |

### `<tl-siwe-button>`

| Attribute | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `chain-id` | number | Yes | - | Chain ID to use for the SIWE message and signature flow. |
| `site-name` | string | Yes | - | Site name shown in the SIWE message. |
| `terms-url` | string | Yes | - | Terms URL included in the SIWE message. |
| `nonce-source` | string | No | block hash nonce | Set to `transient` to fetch a nonce from the Transient API. Otherwise the nonce is derived locally from the latest block and wallet address. |

### `<tl-auction>`

| Attribute | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `chain-id` | number | Yes | - | Chain ID where the auction contracts live. |
| `contract-address` | address | Yes | - | NFT contract address. |
| `token-id` | number | Yes | - | Token ID being auctioned. |
| `auction-house-address` | address | Yes | - | Auction house contract address. |
| `refresh-interval` | number | Yes | - | Polling interval in milliseconds. |
| `view-on-transient` | boolean | No | `true` | Whether to show the "View on Transient" link. |

### `<tl-mint-page-721>`

| Attribute | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `chain-id` | number | Yes | - | Chain ID where the mint contracts live. |
| `contract-address` | address | Yes | - | ERC-721 collection contract address. |
| `mint-contract-address` | address | Yes | - | Mint contract address. |
| `allowlist-url` | string | Yes | - | URL for allowlist data used during presale checks. |
| `slug` | string | Yes | - | Transient collection or drop slug used for external links. |
| `refresh-interval` | number | Yes | - | Polling interval in milliseconds. |
| `view-on-transient` | boolean | No | `true` | Link to Transient instead of OpenSea, for both the "View on" link and the "View" links in the post-mint dialog. Testnet mode always links to Transient. |
| `hide-success-dialog` | boolean | No | `false` | Skip the post-mint reveal dialog and its token metadata lookup. Listen for the mint event instead (see [Custom Events](#custom-events)). Set it as `hide-success-dialog="true"`; a bare attribute reads as false. |
| `minted-offset` | number | No | `0` | Tokens minted outside the drop (e.g. preminted). Added to both the minted count and the total in the supply line, so a 90-token drop with `minted-offset="10"` shows `10/100 minted`. Display only; mint limits still come from the drop. |

### `<tl-mint-page-1155>`

| Attribute | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `chain-id` | number | Yes | - | Chain ID where the mint contracts live. |
| `contract-address` | address | Yes | - | ERC-1155 collection contract address. |
| `token-id` | number | Yes | - | ERC-1155 token ID to mint. |
| `mint-contract-address` | address | Yes | - | Mint contract address. |
| `allowlist-url` | string | Yes | - | URL for allowlist data used during presale checks. |
| `slug` | string | Yes | - | Transient collection or drop slug used for external links. |
| `refresh-interval` | number | Yes | - | Polling interval in milliseconds. |
| `view-on-transient` | boolean | No | `true` | Link to Transient instead of OpenSea, for both the "View on" link and the "View" links in the post-mint dialog. Testnet mode always links to Transient. |
| `hide-success-dialog` | boolean | No | `false` | Skip the post-mint reveal dialog and its token metadata lookup. Listen for the mint event instead (see [Custom Events](#custom-events)). Set it as `hide-success-dialog="true"`; a bare attribute reads as false. |
| `minted-offset` | number | No | `0` | Tokens minted outside the drop (e.g. preminted). Added to both the minted count and the total in the supply line, so a 90-token drop with `minted-offset="10"` shows `10/100 minted`. Display only; mint limits still come from the drop. |

#### Cross-chain minting

Both mint pages let collectors pay with ETH from any supported chain (Ethereum,
Base, Arbitrum, Shape, Robinhood Chain, or their testnets in testnet mode) using
[Relay](https://relay.link). No extra attributes or API keys are needed.

- **Pay on selector.** Collectors pick the chain they want to pay from. A check mark
  appears when the drop's own chain is selected. Only chains Relay currently accepts deposits on are listed; the drop's
  chain is always available.
- **Bridge fee quote.** When a different chain is selected, a live Relay quote
  is fetched and the bridge fee is shown under the selector. On the drop's own
  chain the line reads "No bridge fee", so switching chains doesn't shift the
  layout. The Mint button stays disabled until a valid quote is available.
- **Execution.** Relay bridges the ETH and runs the mint on the drop's chain in
  one flow. The collector only signs on the chain they pay from.
- **Pending payments.** If the payment is sent but the mint can't be confirmed
  yet, the page shows a notice with a link to track it on Relay, and minting is
  paused until it settles. The line under the Mint button then reports whether
  the mint completed or the ETH was refunded.
- **USD estimate.** The price shows an approximate USD value next to the ETH
  amount.

Cross-chain payment only applies to paid, ETH-priced drops in the upcoming,
presale, or public sale phase. Free drops and drops priced in an ERC-20 are
minted on the drop's chain only. Relay uses the same `rpcUrls` from
`window.tlConfig`, and uses Relay's testnet API when `testnet: true`.

#### Delegate or gift

Both mint pages include an optional "Delegate or gift" section. Expanding it
shows an input that takes an address or an ENS name (e.g. `vitalik.eth`). ENS
names resolve on Ethereum mainnet, even in testnet mode or when the host's wagmi
config has no mainnet. While a name is being looked up, the resolved address (or
"No address found") is shown under the input and minting waits. Once a valid
recipient is set, the mint goes to that address instead of the connected wallet,
and the allowlist and allowance checks use the recipient's address.

### `<tl-snr-erc1155tl-raffle>`

| Attribute | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `chain-id` | number | Yes | - | Chain ID where the raffle contract lives. |
| `raffle-contract-address` | address | Yes | - | Send-and-receive raffle contract address. |
| `refresh-interval` | number | Yes | - | Polling interval in milliseconds. |

### `<tl-snr-erc1155tl>`

| Attribute | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `chain-id` | number | Yes | - | Chain ID where the redemption contract lives. |
| `contract-address` | address | Yes | - | Send-and-receive redemption contract address. |
| `input-contract-address` | address | Yes | - | ERC-1155 token contract users send in. |
| `input-token-id` | number | Yes | - | ERC-1155 token ID users send in. |
| `refresh-interval` | number | Yes | - | Polling interval in milliseconds. |

### `<tl-snr-erc721tl>`

| Attribute | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `chain-id` | number | Yes | - | Chain ID where the redemption contract lives. |
| `contract-address` | address | Yes | - | Send-and-receive redemption contract address. |
| `input-contract-address` | address | Yes | - | ERC-721 token contract users send in. |
| `input-token-id` | number | Yes | - | ERC-721 token ID users send in. |
| `refresh-interval` | number | Yes | - | Polling interval in milliseconds. |
| `hide-success-dialog` | boolean | No | `false` | Skip the post-redemption reveal dialog and its token metadata lookup. Listen for `tl-snr-erc721tl-redemption` instead. Set it as `hide-success-dialog="true"`; a bare attribute reads as false. |

### `<tl-snr-currency>`

| Attribute | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `chain-id` | number | Yes | - | Chain ID where the redemption contract lives. |
| `contract-address` | address | Yes | - | Send-and-receive currency redemption contract address. |
| `refresh-interval` | number | Yes | - | Polling interval in milliseconds. |

## Lazy Loading

Embeds lazy-mount by default. Each element first renders a lightweight
placeholder, then mounts the full React/Web3 component when it enters the
viewport. Blockchain reads and polling do not start until that mount happens.

After an embed mounts once, it stays mounted even if the user scrolls away. This
keeps wallet state, open dialogs, form input, and cached query data stable.
Polling pauses while an embed is scrolled out of view or the browser tab is
hidden, and resumes when it comes back. Embeds that read the same contract data
share one polling request.

The bundled stylesheet sets all `<tl-...>` custom elements to `display: block`
so they behave like normal page sections and reserve predictable layout space.
Keep the stylesheet loaded, or add equivalent host-page CSS if you are replacing
the default styles.

## Style Overrides

You need to add the style overrides in the body

The components are built with tailwindcss v4 and Shadcn/ui. 
You'll override css variables for main colors and style.
There are also classes that you can override for more control (advanced).
Transaction progress shows on the action button itself (a spinner and the current
step), and the result (success or error) shows in a line reserved under the button,
so nothing shifts when it appears. Style them with `.tl-tx-button-progress`,
`.tl-tx-status` and its `-success` / `-error` variants.

CSS Variables:
```css
:root {
  --radius: 0.5rem;
  --title-font: "Inter";
  --body-font: "Inter";
  --mono-font: "Roboto Mono";
  --border-width: 2px;
  --background: oklch(1 0 0);
  --foreground: oklch(0.141 0.005 285.823);
  --card: oklch(1 0 0);
  --card-foreground: oklch(0.141 0.005 285.823);
  --popover: oklch(1 0 0);
  --popover-foreground: oklch(0.141 0.005 285.823);
  --primary: oklch(0.21 0.006 285.885);
  --primary-foreground: oklch(0.985 0 0);
  --secondary: oklch(0.967 0.001 286.375);
  --secondary-foreground: oklch(0.21 0.006 285.885);
  --muted: oklch(0.967 0.001 286.375);
  --muted-foreground: oklch(0.552 0.016 285.938);
  --accent: oklch(0.967 0.001 286.375);
  --accent-foreground: oklch(0.21 0.006 285.885);
  --destructive: oklch(0.577 0.245 27.325);
  --border: oklch(0.21 0.006 285.885);
  --input: oklch(0.92 0.004 286.32);
  --dialog: oklch(0.21 0.006 285.885);
  --ring: oklch(0.705 0.015 286.067);
  --chart-1: oklch(0.646 0.222 41.116);
  --chart-2: oklch(0.6 0.118 184.704);
  --chart-3: oklch(0.398 0.07 227.392);
  --chart-4: oklch(0.828 0.189 84.429);
  --chart-5: oklch(0.769 0.188 70.08);
  --sidebar: oklch(0.985 0 0);
  --sidebar-foreground: oklch(0.141 0.005 285.823);
  --sidebar-primary: oklch(0.21 0.006 285.885);
  --sidebar-primary-foreground: oklch(0.985 0 0);
  --sidebar-accent: oklch(0.967 0.001 286.375);
  --sidebar-accent-foreground: oklch(0.21 0.006 285.885);
  --sidebar-border: oklch(0.92 0.004 286.32);
  --sidebar-ring: oklch(0.705 0.015 286.067);
}

.dark {
  --background: oklch(0.141 0.005 285.823);
  --foreground: oklch(0.985 0 0);
  --card: oklch(0.21 0.006 285.885);
  --card-foreground: oklch(0.985 0 0);
  --popover: oklch(0.21 0.006 285.885);
  --popover-foreground: oklch(0.985 0 0);
  --primary: oklch(0.92 0.004 286.32);
  --primary-foreground: oklch(0.21 0.006 285.885);
  --secondary: oklch(0.274 0.006 286.033);
  --secondary-foreground: oklch(0.985 0 0);
  --muted: oklch(0.274 0.006 286.033);
  --muted-foreground: oklch(0.705 0.015 286.067);
  --accent: oklch(0.274 0.006 286.033);
  --accent-foreground: oklch(0.985 0 0);
  --destructive: oklch(0.704 0.191 22.216);
  --border: oklch(0.985 0 0);
  --input: oklch(1 0 0 / 15%);
  --dialog: oklch(0.985 0 0);
  --ring: oklch(0.552 0.016 285.938);
  --chart-1: oklch(0.488 0.243 264.376);
  --chart-2: oklch(0.696 0.17 162.48);
  --chart-3: oklch(0.769 0.188 70.08);
  --chart-4: oklch(0.627 0.265 303.9);
  --chart-5: oklch(0.645 0.246 16.439);
  --sidebar: oklch(0.21 0.006 285.885);
  --sidebar-foreground: oklch(0.985 0 0);
  --sidebar-primary: oklch(0.488 0.243 264.376);
  --sidebar-primary-foreground: oklch(0.985 0 0);
  --sidebar-accent: oklch(0.274 0.006 286.033);
  --sidebar-accent-foreground: oklch(0.985 0 0);
  --sidebar-border: oklch(1 0 0 / 10%);
  --sidebar-ring: oklch(0.552 0.016 285.938);
}
```
Custom Class Overrides:
```css
/* Shared */
.tl-root
.tl-lazy-placeholder
.tl-wrapper
.tl-address-display
.tl-pulse-dot
.tl-chain-icon

/* Transaction feedback (all components) */
.tl-tx-button-progress /* spinner + step shown over a button's label */
.tl-tx-button-spinner
.tl-tx-button-error /* error shown over the Sign In With Ethereum button */
.tl-tx-status /* reserved line under the action button(s) */
.tl-tx-status-busy /* step shown here when the button only has room for a spinner (bid) */
.tl-tx-status-success
.tl-tx-status-error

/* Dialogs */
.tl-dialog-overlay
.tl-dialog-content
.tl-dialog-header
.tl-dialog-footer
.tl-dialog-title
.tl-dialog-description
.tl-dialog-action
.tl-dialog-cancel
.tl-dialog-close

/* Inputs and selects */
.tl-input
.tl-select-trigger
.tl-select-content
.tl-select-item

/* Typography */
.tl-title-2
.tl-title-3
.tl-title-4
.tl-paragraph
.tl-caption

/* Buttons */
.tl-button-default
.tl-button-destructive
.tl-button-outline
.tl-button-secondary
.tl-button-ghost
.tl-button-link
.tl-button-size-default
.tl-button-size-sm
.tl-button-size-lg
.tl-button-size-icon

/* Counter */
.tl-counter-root
.tl-counter-decrement-button
.tl-counter-increment-button
.tl-counter-max-button
.tl-counter-display
.tl-counter-minus-icon
.tl-counter-plus-icon

/* Countdown */
.tl-countdown-root
.tl-countdown-text-group
.tl-countdown-label
.tl-countdown-time

/* Connect and SIWE buttons */
.tl-connect-button
.tl-siwe-button
.tl-siwe-connect-button

/* Auction */
.tl-auction-root
.tl-auction-top-section
.tl-auction-price-label
.tl-auction-price-display
.tl-auction-highest-bidder-section
.tl-auction-highest-bidder-display
.tl-auction-button-group
.tl-auction-submit-bid-button
.tl-auction-buy-now-button
.tl-auction-settle-button
.tl-auction-connect-button
.tl-auction-duration-caption
.tl-auction-bottom-text-section
.tl-auction-view-on-transient-text
.tl-auction-bids-caption
.tl-auction-history-title
.tl-auction-history-group
.tl-auction-history-loading
.tl-auction-history-error
.tl-auction-history-empty
.tl-auction-history-list-entry
.tl-auction-history-cancel-entry
.tl-auction-history-bid-entry
.tl-auction-history-settle-entry
.tl-auction-history-buy-now-entry
.tl-auction-empty-state-container
.tl-auction-bid-title
.tl-auction-bid-root
.tl-auction-bid-input-group
.tl-auction-bid-input
.tl-auction-bid-button
.tl-auction-min-bid

/* Mint pages */
.tl-mint-root
.tl-mint-not-configured-text
.tl-mint-top-section
.tl-mint-phase
.tl-mint-supply
.tl-mint-middle-section
.tl-mint-middle-left-section
.tl-mint-price-caption
.tl-mint-price-row
.tl-mint-price
.tl-mint-usd-price
.tl-mint-protocol-fee-caption
.tl-mint-middle-right-section
.tl-mint-allowance-caption
.tl-mint-bottom-section
.tl-mint-button
.tl-mint-connect-button
.tl-mint-recipient-section
.tl-mint-recipient-display
.tl-mint-disabled-text
.tl-mint-view-on-transient-text

/* Mint pages: cross-chain "Pay on" selector */
.tl-mint-pay-on-section
.tl-mint-pay-on-caption
.tl-mint-pay-on-trigger
.tl-mint-pay-on-value
.tl-mint-pay-on-content
.tl-mint-pay-on-item
.tl-mint-pay-on-chain-icon
.tl-mint-pay-on-chain-name
.tl-mint-pay-on-native-check
.tl-mint-pay-on-quote
.tl-mint-pending-payment-text
.tl-mint-pending-payment-link

/* Mint pages: "Delegate or gift" recipient */
.tl-mint-gift-section
.tl-mint-gift-toggle
.tl-mint-gift-caption
.tl-mint-gift-icon
.tl-mint-gift-optional
.tl-mint-gift-chevron
.tl-mint-gift-content /* animated wrapper around the input group */
.tl-mint-gift-input-group
.tl-mint-recipient-input
.tl-mint-gift-error
.tl-mint-gift-ens-hint

/* Mint pages: success dialog */
.tl-mint-success-dialog-root
.tl-mint-recipient-dialog /* token list inside the success dialog */
.tl-mint-success-token-root
.tl-mint-success-token-image
.tl-mint-success-token-placeholder
.tl-mint-success-token-text
.tl-mint-success-token-title
.tl-mint-success-view-on-opensea-text
.tl-mint-success-loading-text

/* Send and receive */
.tl-snr-root
.tl-snr-redemption-data-container
.tl-snr-user-data-container
.tl-snr-connect-button
.tl-snr-section-title-wrapper
.tl-snr-section-title
.tl-snr-data-span
.tl-snr-link
.tl-snr-counter-container
.tl-snr-actions-container
.tl-snr-redemption-disabled-text
.tl-snr-action-button
.tl-snr-success-dialog-root
.tl-snr-success-dialog
.tl-snr-success-token-root
.tl-snr-success-token-image
.tl-snr-success-token-placeholder
.tl-snr-success-token-text
.tl-snr-success-token-title
.tl-snr-success-view-on-opensea-text
.tl-snr-success-loading-text
```

## Custom Events

The components dispatch events on `document` so you can hook in your own logic
(analytics, confirmations, redirects, etc.). Each event carries its data on the
standard `event.detail` field:

```js
document.addEventListener("tl-mint-721", (event) => {
  console.log("Minted!", event.detail);
  // e.g. { sender, chainId, contractAddress, logs }
});
```

Wallet status is also exposed as a global snapshot for synchronous checks,
including after page refresh/reconnect flows:

```js
window.tlWallet?.isConnected;
window.tlWallet?.address;
window.tlWallet?.chainId;
window.tlWallet?.status;
```

`window.tlWallet` is updated from the shared Wagmi account state whenever an
embed with Web3 support mounts and whenever the wallet status, address, or chain
changes. It is a snapshot, so read it again when you need the latest value.

The snapshot shape is:

```ts
type TLWalletStatus = {
  status: "connected" | "connecting" | "reconnecting" | "disconnected";
  isConnected: boolean;
  address?: `0x${string}`;
  chainId?: number;
};
```

For refresh-safe integrations, read the current snapshot once and then listen
for future changes:

```js
function handleWalletStatus(wallet) {
  if (!wallet?.isConnected) {
    console.log("No wallet connected");
    return;
  }

  console.log("Connected wallet:", wallet.address);
  console.log("Connected chain:", wallet.chainId);
}

handleWalletStatus(window.tlWallet);

document.addEventListener("tl-wallet-status-change", (event) => {
  handleWalletStatus(event.detail);
});
```

The legacy `tl-wallet-connect` and `tl-wallet-disconnect` events are still
emitted for compatibility. Prefer `window.tlWallet` plus
`tl-wallet-status-change` when your page needs to know the current wallet state
after a refresh, reconnect, account switch, or chain switch.

| Event | Fired when | `event.detail` contains |
| --- | --- | --- |
| `tl-wallet-connect` | A wallet connects | `address` |
| `tl-wallet-disconnect` | A wallet disconnects | _(none)_ |
| `tl-wallet-status-change` | Wallet status, address, or chain changes | `status, isConnected, address?, chainId?` |
| `tl-auction-bid` | A bid is placed | `sender, chainId, contractAddress, tokenId, listing?` |
| `tl-buy-now` | An item is bought now | `sender, chainId, contractAddress, tokenId, listing?` |
| `tl-auction-settle` | An auction is settled | `sender, chainId, contractAddress, tokenId, listing?` |
| `tl-mint-721` | An ERC-721 is minted | `sender, chainId, contractAddress, logs` |
| `tl-mint-1155` | An ERC-1155 is minted | `sender, chainId, contractAddress, tokenId` |
| `tl-siwe` | A user signs in with Ethereum | `message, signature` |
| `tl-snr-erc1155tl-raffle-entry` | A raffle entry is submitted | `sender, chainId, raffleContractAddress` |
| `tl-snr-erc1155tl-raffle-claim` | A raffle prize is claimed | `sender, chainId, raffleContractAddress, isWinner` |
| `tl-snr-currency-redemption` | A currency redemption succeeds | `sender, chainId, contractAddress, numRedemptions` |
| `tl-snr-erc1155tl-redemption` | An ERC-1155 redemption succeeds | `sender, chainId, contractAddress, numRedemptions` |
| `tl-snr-erc721tl-redemption` | An ERC-721 redemption succeeds | `sender, chainId, contractAddress, numRedemptions, logs` |

For cross-chain mints, `chainId` in `tl-mint-721` and `tl-mint-1155` is the
drop's chain, not the chain the collector paid on, and `logs` in `tl-mint-721`
come from the mint transaction on the drop's chain. If a cross-chain payment is
still pending when the mint flow ends, the mint event fires later, once Relay
reports the mint completed; `sender` is still the wallet that paid. A mint that
was refunded or failed does not fire an event. `logs` is an empty array if the
mint transaction's receipt can't be fetched, so don't rely on it being
non-empty.

## License

[MIT](LICENSE)
