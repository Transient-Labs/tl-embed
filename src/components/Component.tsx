import { ReactNode } from "react";
import { Web3Provider } from "./Web3Provider";
import { config } from "@/lib/constants";
import { Toaster } from "./ui/sonner";

export const Component = ({ children }: { children: ReactNode }) => {
  return (
    <div className={`${config?.mode || "light"}`}>
      <Web3Provider>{children}</Web3Provider>
      <Toaster position="bottom-center" closeButton />
    </div>
  );
};
