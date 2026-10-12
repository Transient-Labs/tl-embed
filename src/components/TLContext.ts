import { createContext, useContext } from "react";

type TLContextValue = {
  openConnectModal?: () => void;
  renderToaster: boolean;
};

export const TLContext = createContext<TLContextValue | undefined>(undefined);

export const useTLContext = () => useContext(TLContext);

/**
 * Opens whichever connect modal is available: ConnectKit's when standalone, the host's
 * `onConnectWallet` when running inside a host app.
 */
export const useConnectModal = () => {
  const ctx = useTLContext();
  return () => {
    if (ctx?.openConnectModal) {
      ctx.openConnectModal();
    } else {
      console.warn(
        "tl-embeds: no connect modal available, pass onConnectWallet to TLProvider",
      );
    }
  };
};
