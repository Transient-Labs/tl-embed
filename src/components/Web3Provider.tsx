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
} from "wagmi/chains";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ConnectKitProvider, getDefaultConfig } from "connectkit";
import { config } from "@/lib/constants";
import { ReactNode } from "react";
import {
  triggerWalletConnectEvent,
  triggerWalletDisconnectEvent,
} from "@/lib/events";
import { Address } from "@/lib/types";

export const web3Config = createConfig(
  getDefaultConfig({
    // Your dApps chains
    chains: config?.testnet
      ? [sepolia, shapeSepolia, baseSepolia, arbitrumSepolia]
      : [mainnet, shape, base, arbitrum],
    transports: {
      // RPC URL for each chain
      [mainnet.id]: http(
        config?.rpcUrls?.ethereum || "https://ethereum-rpc.publicnode.com",
      ),
      [sepolia.id]: http(
        config?.rpcUrls?.sepolia ||
          "https://ethereum-sepolia-rpc.publicnode.com",
      ),
      [shape.id]: http(
        config?.rpcUrls?.shape || "https://mainnet.shape.network",
      ),
      [shapeSepolia.id]: http(
        config?.rpcUrls?.shapeSepolia || "https://sepolia.shape.network",
      ),
      [base.id]: http(
        config?.rpcUrls?.base || "https://base-rpc.publicnode.com",
      ),
      [baseSepolia.id]: http(
        config?.rpcUrls?.baseSepolia ||
          "https://base-sepolia-rpc.publicnode.com",
      ),
      [arbitrum.id]: http(
        config?.rpcUrls?.arbitrum || "https://arbitrum-one-rpc.publicnode.com",
      ),
      [arbitrumSepolia.id]: http(
        config?.rpcUrls?.arbitrumSepolia ||
          "https://arbitrum-sepolia-rpc.publicnode.com",
      ),
    },

    // Required API Keys
    walletConnectProjectId: config?.walletConnectProjectId || "",

    // Required App Info
    appName: config?.appName || "",
    appDescription: config?.appDescription || "",
    enableAaveAccount: false,
  }),
);

const queryClient = new QueryClient();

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
    enforceSupportedChains: true,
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
  return (
    <WagmiProvider config={web3Config}>
      <QueryClientProvider client={queryClient}>
        <ConnectKitProvider
          {...connectKitProps}
          onConnect={({ address }) => {
            if (sendWalletEvents)
              triggerWalletConnectEvent({ address: address as Address });
          }}
          onDisconnect={() => {
            if (sendWalletEvents) triggerWalletDisconnectEvent();
          }}
        >
          {children}
        </ConnectKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
};
