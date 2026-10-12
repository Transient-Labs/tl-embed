import { ReactNode } from "react";
import { setConfig } from "@/lib/constants";
import { TLConfig } from "@/lib/types";
import { TLContext } from "./TLContext";

/**
 * Runs the components inside a host app's own WagmiProvider instead of the standalone
 * ConnectKit setup. Embeds detect the host's WagmiProvider and use its config, so wallet
 * state is shared with the rest of the app.
 *
 * - `config`: only `testnet` and `rpcUrls` apply (theme and wallet settings belong to the host)
 * - `onConnectWallet`: opens the host's connect modal
 */
export const TLProvider = ({
  children,
  config,
  onConnectWallet,
}: {
  children: ReactNode;
  config?: TLConfig;
  onConnectWallet?: () => void;
}) => {
  // Set during render so it's in place before any child reads it
  setConfig(config);

  return (
    <TLContext.Provider value={{ openConnectModal: onConnectWallet }}>
      {children}
    </TLContext.Provider>
  );
};
