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
import { QueryClientProvider } from "@tanstack/react-query";
import { ConnectKitProvider, getDefaultConfig } from "connectkit";
import { config, isTestnetMode } from "@/lib/constants";
import { ReactNode, useEffect } from "react";
import { getAccount, watchAccount } from "wagmi/actions";
import {
  triggerWalletConnectEvent,
  triggerWalletDisconnectEvent,
  triggerWalletStatusChangeEvent,
} from "@/lib/events";
import { Address, WalletStatus } from "@/lib/types";
import { queryClient } from "@/lib/queryClient";
import {
  clearWalletConnectDeepLink,
  syncWalletConnectDeepLink,
} from "@/lib/walletConnectDeepLink";

// RPC URL for each chain
export const rpcUrls: Record<number, string> = {
  [mainnet.id]:
    config?.rpcUrls?.ethereum || "https://ethereum-rpc.publicnode.com",
  [sepolia.id]:
    config?.rpcUrls?.sepolia || "https://ethereum-sepolia-rpc.publicnode.com",
  [shape.id]: config?.rpcUrls?.shape || "https://mainnet.shape.network",
  [shapeSepolia.id]:
    config?.rpcUrls?.shapeSepolia || "https://sepolia.shape.network",
  [base.id]: config?.rpcUrls?.base || "https://base-rpc.publicnode.com",
  [baseSepolia.id]:
    config?.rpcUrls?.baseSepolia || "https://base-sepolia-rpc.publicnode.com",
  [arbitrum.id]:
    config?.rpcUrls?.arbitrum || "https://arbitrum-one-rpc.publicnode.com",
  [arbitrumSepolia.id]:
    config?.rpcUrls?.arbitrumSepolia ||
    "https://arbitrum-sepolia-rpc.publicnode.com",
  [robinhood.id]:
    config?.rpcUrls?.robinhood || "https://robinhood-rpc.publicnode.com",
  [robinhoodTestnet.id]:
    config?.rpcUrls?.robinhoodTestnet ||
    "https://robinhood-sepolia-rpc.publicnode.com",
};

export const web3Config = createConfig(
  getDefaultConfig({
    // Your dApps chains
    chains: isTestnetMode
      ? [sepolia, shapeSepolia, baseSepolia, arbitrumSepolia, robinhoodTestnet]
      : [mainnet, shape, base, arbitrum, robinhood],
    transports: {
      [mainnet.id]: http(rpcUrls[mainnet.id]),
      [sepolia.id]: http(rpcUrls[sepolia.id]),
      [shape.id]: http(rpcUrls[shape.id]),
      [shapeSepolia.id]: http(rpcUrls[shapeSepolia.id]),
      [base.id]: http(rpcUrls[base.id]),
      [baseSepolia.id]: http(rpcUrls[baseSepolia.id]),
      [arbitrum.id]: http(rpcUrls[arbitrum.id]),
      [arbitrumSepolia.id]: http(rpcUrls[arbitrumSepolia.id]),
      [robinhood.id]: http(rpcUrls[robinhood.id]),
      [robinhoodTestnet.id]: http(rpcUrls[robinhoodTestnet.id]),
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

  const account = getAccount(web3Config);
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
    unwatchWalletAccount = watchAccount(web3Config, {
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

const connectKitProps = {
  theme: "default" as any,
  mode: config?.mode,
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

  return (
    <WagmiProvider config={web3Config}>
      <QueryClientProvider client={queryClient}>
        <ConnectKitProvider {...connectKitProps}>{children}</ConnectKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
};
