import { ConnectKitButton } from "connectkit";
import { Button } from "../components/ui/button";
import { abbreviateAddress } from "../lib/utils";
import { Component } from "@/components/Component";

export const ConnectButton = ({
  variant = "default",
}: {
  variant?:
    | "default"
    | "destructive"
    | "outline"
    | "secondary"
    | "ghost"
    | "link";
}) => {
  return (
    <Component sendWalletEvents={true} lazyMount={false}>
      <ConnectKitButton.Custom>
        {({ isConnected, show, address, ensName }) => {
          return (
            <Button
              onClick={show}
              variant={variant}
              className="rounded-lg tl-connect-button"
            >
              {isConnected ? ensName || abbreviateAddress(address) : "Connect"}
            </Button>
          );
        }}
      </ConnectKitButton.Custom>
    </Component>
  );
};
