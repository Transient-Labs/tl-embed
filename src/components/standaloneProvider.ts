import type { ComponentType, ReactNode } from "react";

type StandaloneProvider = ComponentType<{
  children: ReactNode;
  sendWalletEvents?: boolean;
}>;

// The standalone wallet setup (Web3Provider, ConnectKit), registered by the web component entry.
// The npm package never registers it, so ConnectKit isn't bundled into host apps.
let standaloneProvider: StandaloneProvider | undefined;

export function setStandaloneProvider(provider: StandaloneProvider) {
  standaloneProvider = provider;
}

export function getStandaloneProvider() {
  return standaloneProvider;
}
