import { Button } from "@/components/ui/button";
import { useConnectModal } from "@/components/TLContext";
import { toast } from "sonner";
import { encodeAbiParameters, keccak256 } from "viem";
import { useAccount, useConfig } from "wagmi";
import { getBlockNumber, signMessage, switchChain } from "wagmi/actions";
import { createSiweMessage } from "viem/siwe";
import { isMainnetChain, toastError } from "@/lib/utils";
import { triggerSiweEvent } from "@/lib/events";
import { Component } from "@/components/Component";

const SignInWithEthereumComponent = ({
  chainId,
  siteName,
  termsUrl,
  nonceSource,
}: {
  chainId: number;
  siteName: string;
  termsUrl: string;
  nonceSource?: string;
}) => {
  const web3Config = useConfig();
  const { address, chainId: currentChainId } = useAccount();
  const openConnectModal = useConnectModal();

  async function signIn() {
    try {
      // Checks
      if (!address) {
        toast.error("Please connect your wallet");
        return;
      }

      // Switch to correct chain
      if (!currentChainId || currentChainId !== 1) {
        await switchChain(web3Config, {
          chainId,
        });
      }

      // Get nonce
      let nonce = "";
      if (nonceSource === "transient") {
        // Get nonce from Transient API
        const url = isMainnetChain(chainId)
          ? "https://api.transient.xyz/v1/account/nonce"
          : "https://api-dev.transient.xyz/v1/account/nonce";

        const response = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            raw_address: address,
            chain: chainId,
            ecosystem: "EVM",
          }),
        });

        if (!response.ok) {
          toast.error("Failed to fetch nonce from Transient");
          return;
        }

        const data = await response.json();
        nonce = data.nonce;
      } else {
        // Create nonce from latest ethereum block number & ethereum address hashed together
        const blockNumber = await getBlockNumber(web3Config, {
          chainId,
        });
        nonce = keccak256(
          encodeAbiParameters(
            [
              { name: "blockNumber", type: "uint256" },
              { name: "userAddress", type: "address" },
            ],
            [blockNumber, address],
          ),
        );
      }

      // Create message
      const d = new Date();
      d.setMinutes(d.getMinutes() + 5);
      const message = createSiweMessage({
        address,
        chainId,
        domain: window.location.host,
        uri: window.location.href,
        nonce,
        version: "1",
        statement: `${siteName} is asking for your signature to verify your ownership of your digital wallet. ${
          termsUrl
            ? "By signing this message, you acknowledge and agree to our Terms of Service found here: " +
              termsUrl
            : ""
        }`,
        expirationTime: d,
      });

      // Get signature
      const signature = await signMessage(web3Config, {
        message,
      });

      // Emit event for external js to capture
      triggerSiweEvent({ message, signature });
    } catch (e) {
      toastError(e);
    }
  }

  return address ? (
    <Button onClick={signIn} className="rounded-lg tl-siwe-button">
      Sign In With Ethereum
    </Button>
  ) : (
    <Button
      variant="outline"
      onClick={() => openConnectModal()}
      className="rounded-lg tl-siwe-connect-button"
    >
      Connect Wallet
    </Button>
  );
};

export const SignInWithEthereum = ({
  chainId,
  siteName,
  termsUrl,
  nonceSource,
}: {
  chainId: number;
  siteName: string;
  termsUrl: string;
  nonceSource?: string;
}) => {
  return (
    <Component lazyMount={false}>
      <SignInWithEthereumComponent
        chainId={chainId}
        siteName={siteName}
        termsUrl={termsUrl}
        nonceSource={nonceSource}
      />
    </Component>
  );
};
