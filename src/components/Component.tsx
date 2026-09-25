import { ReactNode, useEffect, useRef, useState } from "react";
import { Web3Provider } from "./Web3Provider";
import { RpcViewportContext } from "./RpcViewport";
import { config } from "@/lib/constants";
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
  const [renderToaster, setRenderToaster] = useState(false);
  const [hasEverEnteredView, setHasEverEnteredView] = useState(!lazyMount);
  const [isNearViewport, setIsNearViewport] = useState(!lazyMount);

  useEffect(() => {
    // dark/light mode
    const body = document.body;
    const mode = config?.mode || "light";

    if (!body.classList.contains(mode)) {
      body.classList.add(mode);
    }

    // add toaster
    setTimeout(() => {
      if (!document.getElementById("tl-toaster")) {
        setRenderToaster(true);
      }
    }, Math.random() * 500);
  }, []);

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
    <div ref={rootRef} className={`${config?.mode || "light"} w-full tl-root`}>
      {hasEverEnteredView ? (
        <RpcViewportContext.Provider value={isNearViewport}>
          <Web3Provider sendWalletEvents={sendWalletEvents}>
            {children}
          </Web3Provider>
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
