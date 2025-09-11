import { ReactNode, useEffect, useState } from "react";
import { Web3Provider } from "./Web3Provider";
import { config } from "@/lib/constants";
import { Toaster } from "./ui/sonner";

export const Component = ({
  children,
  sendWalletEvents,
}: {
  children: ReactNode;
  sendWalletEvents?: boolean;
}) => {
  const [renderToaster, setRenderToaster] = useState(false);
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

  return (
    <div className={`${config?.mode || "light"} w-full tl-root`}>
      <Web3Provider sendWalletEvents={sendWalletEvents}>
        {children}
      </Web3Provider>
      {renderToaster && (
        <div id="tl-toaster">
          <Toaster position="bottom-center" closeButton />
        </div>
      )}
    </div>
  );
};
