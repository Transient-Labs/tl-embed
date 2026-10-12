import { WagmiProvider, createConfig, http } from "wagmi";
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
import { ConnectKitProvider, getDefaultConfig, useModal } from "connectkit";
import { getConfig, isTestnetMode } from "@/lib/constants";
import { ReactNode, useEffect, useMemo } from "react";
import { getAccount, watchAccount } from "wagmi/actions";
import {
  triggerWalletConnectEvent,
  triggerWalletDisconnectEvent,
  triggerWalletStatusChangeEvent,
} from "@/lib/events";
import { Address, WalletStatus } from "@/lib/types";
import { getRpcUrl } from "@/lib/rpcUrls";
import { TLContext } from "./TLContext";
import {
  clearWalletConnectDeepLink,
  syncWalletConnectDeepLink,
} from "@/lib/walletConnectDeepLink";

const createWeb3Config = () => {
  const config = getConfig();
  return createConfig(
    getDefaultConfig({
      // Your dApps chains
      chains: isTestnetMode()
        ? [sepolia, shapeSepolia, baseSepolia, arbitrumSepolia, robinhoodTestnet]
        : [mainnet, shape, base, arbitrum, robinhood],
      transports: {
        [mainnet.id]: http(getRpcUrl(mainnet.id)),
        [sepolia.id]: http(getRpcUrl(sepolia.id)),
        [shape.id]: http(getRpcUrl(shape.id)),
        [shapeSepolia.id]: http(getRpcUrl(shapeSepolia.id)),
        [base.id]: http(getRpcUrl(base.id)),
        [baseSepolia.id]: http(getRpcUrl(baseSepolia.id)),
        [arbitrum.id]: http(getRpcUrl(arbitrum.id)),
        [arbitrumSepolia.id]: http(getRpcUrl(arbitrumSepolia.id)),
        [robinhood.id]: http(getRpcUrl(robinhood.id)),
        [robinhoodTestnet.id]: http(getRpcUrl(robinhoodTestnet.id)),
      },

      // Required API Keys
      walletConnectProjectId: config?.walletConnectProjectId || "",

      // Required App Info
      appName: config?.appName || "",
      appDescription: config?.appDescription || "",
      enableAaveAccount: false,

      // Coinbase Wallet SDK injects a Coinbase analytics script unless telemetry
      // is explicitly disabled, so always turn it off.
      coinbaseWalletPreference: {
        options: "all",
        telemetry: false,
      },
    }),
  );
};

// Standalone wagmi config, created on first use so importing this module has no side effects.
// Inside a host app the host's config is used instead (see Component).
let web3Config: ReturnType<typeof createWeb3Config> | undefined;

export function getWeb3Config() {
  web3Config ??= createWeb3Config();
  return web3Config;
}

let activeWalletStatusWatchers = 0;
let walletEventSenderCount = 0;
let unwatchWalletAccount: (() => void) | undefined;
let currentWalletStatus: WalletStatus | undefined;

const walletStatusFromAccount = (
  account: ReturnType<typeof getAccount>,
): WalletStatus => ({
  status: account.status,
  isConnected: account.isConnected,
  address: account.address as Address | undefined,
  chainId: account.chainId,
});

const walletStatusChanged = (
  previous: WalletStatus | undefined,
  next: WalletStatus,
) =>
  !previous ||
  previous.status !== next.status ||
  previous.isConnected !== next.isConnected ||
  previous.address !== next.address ||
  previous.chainId !== next.chainId;

const setWalletStatus = (next: WalletStatus) => {
  const previous = currentWalletStatus ?? window.tlWallet;
  const changed = walletStatusChanged(previous, next);

  currentWalletStatus = next;
  window.tlWallet = next;

  if (!changed) return false;

  triggerWalletStatusChangeEvent(next);

  if (walletEventSenderCount > 0) {
    if (!previous?.isConnected && next.isConnected && next.address) {
      triggerWalletConnectEvent({ address: next.address });
    }

    if (previous?.isConnected && !next.isConnected) {
      triggerWalletDisconnectEvent();
    }
  }

  return true;
};

const registerWalletStatusWatcher = (sendWalletEvents?: boolean) => {
  activeWalletStatusWatchers += 1;

  const hadWalletEventSenders = walletEventSenderCount > 0;
  if (sendWalletEvents) walletEventSenderCount += 1;

  const account = getAccount(getWeb3Config());
  const changed = setWalletStatus(walletStatusFromAccount(account));
  void syncWalletConnectDeepLink(account);

  if (
    sendWalletEvents &&
    !hadWalletEventSenders &&
    !changed &&
    currentWalletStatus?.isConnected &&
    currentWalletStatus.address
  ) {
    triggerWalletConnectEvent({ address: currentWalletStatus.address });
  }

  if (!unwatchWalletAccount) {
    unwatchWalletAccount = watchAccount(getWeb3Config(), {
      onChange: (account, prevAccount) => {
        setWalletStatus(walletStatusFromAccount(account));
        if (prevAccount.isConnected && !account.isConnected) {
          clearWalletConnectDeepLink();
        } else {
          void syncWalletConnectDeepLink(account);
        }
      },
    });
  }

  return () => {
    activeWalletStatusWatchers = Math.max(0, activeWalletStatusWatchers - 1);
    if (sendWalletEvents) {
      walletEventSenderCount = Math.max(0, walletEventSenderCount - 1);
    }

    if (activeWalletStatusWatchers === 0) {
      unwatchWalletAccount?.();
      unwatchWalletAccount = undefined;
    }
  };
};

const connectKitProps = () => ({
  theme: "default" as any,
  mode: getConfig()?.mode,
  customTheme: {
    "--ck-font-family": "var(--body-font)",
    "--ck-border-radius": "var(--radius)",
    "--ck-qr-border-radius": "var(--radius)",
    "--ck-primary-button-border-radius": "var(--radius)",
    "--ck-primary-button-hover-border-radius": "var(--radius)",
    "--ck-secondary-button-border-radius": "var(--radius)",
    "--ck-secondary-button-hover-border-radius": "var(--radius)",
    "--ck-tertiary-button-border-radius": "var(--radius)",
    "--ck-tertiary-button-hover-border-radius": "var(--radius)",
  },
  options: {
    disclaimer: (
      <>
        By connecting your wallet you agree to the{" "}
        <a
          target="_blank"
          rel="noopener noreferrer"
          href="https://transientlabs.xyz/terms"
        >
          Terms of Service
        </a>{" "}
        and{" "}
        <a
          target="_blank"
          rel="noopener noreferrer"
          href="https://transientlabs.xyz/privacy-policy"
        >
          Privacy Policy
        </a>
      </>
    ),
  },
});

// Exposes ConnectKit's modal to the embeds through the same context a host app uses
const ConnectKitModalBridge = ({ children }: { children: ReactNode }) => {
  const { setOpen } = useModal();
  return (
    <TLContext.Provider
      value={{ openConnectModal: () => setOpen(true), renderToaster: true }}
    >
      {children}
    </TLContext.Provider>
  );
};

export const Web3Provider = ({
  children,
  sendWalletEvents,
}: {
  children: ReactNode;
  sendWalletEvents?: boolean;
}) => {
  useEffect(
    () => registerWalletStatusWatcher(sendWalletEvents),
    [sendWalletEvents],
  );

  const ckProps = useMemo(connectKitProps, []);

  return (
    <WagmiProvider config={getWeb3Config()}>
      <ConnectKitProvider {...ckProps}>
        <ConnectKitModalBridge>{children}</ConnectKitModalBridge>
      </ConnectKitProvider>
    </WagmiProvider>
  );
};
