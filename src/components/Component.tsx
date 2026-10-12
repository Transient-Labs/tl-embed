import { ReactNode, useContext, useEffect, useRef, useState } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { WagmiContext } from "wagmi";
import { getStandaloneProvider } from "./standaloneProvider";
import { RpcViewportContext } from "./RpcViewport";
import { useTLContext } from "./TLContext";
import { getConfig } from "@/lib/constants";
import { queryClient } from "@/lib/queryClient";
import { Toaster } from "./ui/sonner";
import { cn } from "@/lib/utils";

export const Component = ({
  children,
  sendWalletEvents,
  lazyMount = true,
  lazyPlaceholderClassName,
  lazyRootMargin = "100px",
}: {
  children: ReactNode;
  sendWalletEvents?: boolean;
  lazyMount?: boolean;
  lazyPlaceholderClassName?: string;
  lazyRootMargin?: string;
}) => {
  const rootRef = useRef<HTMLDivElement>(null);
  // Inside a host app's WagmiProvider, use its config and wallet state and leave theming to the host
  const isHosted = !!useContext(WagmiContext);
  const StandaloneProvider = getStandaloneProvider();
  if (!isHosted && !StandaloneProvider) {
    throw new Error(
      "tl-embeds: components must be rendered inside a WagmiProvider (and TLProvider)",
    );
  }
  const tlContext = useTLContext();
  const mode = isHosted ? undefined : getConfig()?.mode || "light";
  const [renderToaster, setRenderToaster] = useState(false);
  const [hasEverEnteredView, setHasEverEnteredView] = useState(!lazyMount);
  const [isNearViewport, setIsNearViewport] = useState(!lazyMount);

  useEffect(() => {
    // dark/light mode
    const body = document.body;
    if (mode && !body.classList.contains(mode)) {
      body.classList.add(mode);
    }

    // add toaster
    if (tlContext?.renderToaster === false) return;
    const timeout = setTimeout(() => {
      if (!document.getElementById("tl-toaster")) {
        setRenderToaster(true);
      }
    }, Math.random() * 500);
    return () => clearTimeout(timeout);
  }, [mode, tlContext?.renderToaster]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !("IntersectionObserver" in window)) {
      setHasEverEnteredView(true);
      setIsNearViewport(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsNearViewport(entry.isIntersecting);
        if (entry.isIntersecting) {
          setHasEverEnteredView(true);
        }
      },
      { rootMargin: lazyRootMargin, threshold: 0.01 },
    );

    observer.observe(root);

    return () => observer.disconnect();
  }, [lazyRootMargin]);

  return (
    <div ref={rootRef} className={cn(mode, "w-full tl-root")}>
      {hasEverEnteredView ? (
        <RpcViewportContext.Provider value={isNearViewport}>
          {/* Always our own QueryClient, shared RPC polling refetches through it */}
          <QueryClientProvider client={queryClient}>
            {isHosted || !StandaloneProvider ? (
              children
            ) : (
              <StandaloneProvider sendWalletEvents={sendWalletEvents}>
                {children}
              </StandaloneProvider>
            )}
          </QueryClientProvider>
        </RpcViewportContext.Provider>
      ) : (
        <div
          aria-hidden="true"
          className={cn(
            "w-full max-w-full sm:w-[28rem] min-h-32 rounded-lg border-(length:--border-width) border-border bg-muted/40 animate-pulse tl-lazy-placeholder",
            lazyPlaceholderClassName,
          )}
        />
      )}
      {renderToaster && (
        <div id="tl-toaster">
          <Toaster position="bottom-center" closeButton />
        </div>
      )}
    </div>
  );
};
