import type { getAccount } from "wagmi/actions";

// WalletConnect's sign-client reads this key before each request and, if set, deep links
// the user back into their wallet. ConnectKit opens the wallet with its own links and never
// writes it, so on mobile transaction requests would sit unseen in the wallet.
const WALLETCONNECT_DEEPLINK_CHOICE = "WALLETCONNECT_DEEPLINK_CHOICE";

type WalletConnectProvider = {
  session?: {
    peer?: {
      metadata?: {
        name?: string;
        redirect?: { native?: string; universal?: string };
      };
    };
  };
};

const isMobile = () =>
  /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  // iPadOS reports a desktop Mac user agent
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

// Normalize a native scheme so sign-client builds `<scheme>://wc?requestId=...`
const formatNativeLink = (link: string) => {
  if (link.includes("://")) return link;
  return `${link.replace(/[/:]/g, "")}://`;
};

/**
 * Store the connected wallet's deep link so WalletConnect requests reopen the wallet on mobile.
 * Prefers the native scheme since sign-client opens it in the same tab, which isn't popup blocked
 * after async work (e.g. fetching a cross-chain quote) between the user's tap and the request.
 */
export async function syncWalletConnectDeepLink(
  account: ReturnType<typeof getAccount>,
) {
  try {
    if (account.status !== "connected") return;
    if (account.connector?.id !== "walletConnect") return;
    if (!isMobile()) return;

    const provider =
      (await account.connector.getProvider()) as WalletConnectProvider;
    const metadata = provider?.session?.peer?.metadata;
    const native = metadata?.redirect?.native;
    const href = native
      ? formatNativeLink(native)
      : metadata?.redirect?.universal;
    if (!href) return;

    localStorage.setItem(
      WALLETCONNECT_DEEPLINK_CHOICE,
      JSON.stringify({ href, name: metadata?.name ?? "" }),
    );
  } catch (e) {
    console.warn("Unable to store WalletConnect deep link", e);
  }
}

export function clearWalletConnectDeepLink() {
  try {
    localStorage.removeItem(WALLETCONNECT_DEEPLINK_CHOICE);
  } catch {
    // storage unavailable
  }
}
