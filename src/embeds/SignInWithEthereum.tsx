import { Button } from "@/components/ui/button";
import { web3Config } from "@/components/Web3Provider";
import { useModal } from "connectkit";
import { toast } from "sonner";
import { encodeAbiParameters, keccak256 } from "viem";
import { useAccount } from "wagmi";
import { getBlockNumber, signMessage, switchChain } from "wagmi/actions";
import { createSiweMessage } from "viem/siwe";
import { toastError } from "@/lib/utils";
import { triggerSiweEvent } from "@/lib/events";
import { Component } from "@/components/Component";

const SignInWithEthereumComponent = ({
  siteName,
  termsUrl,
}: {
  siteName: string;
  termsUrl: string;
}) => {
  const { address, chainId } = useAccount();
  const { setOpen: openCkModal } = useModal();

  async function signIn() {
    try {
      // Checks
      if (!address) {
        toast.error("Please connect your wallet");
        return;
      }

      // Switch to mainnet ETH
      if (!chainId || chainId !== 1) {
        await switchChain(web3Config, {
          chainId: 1,
        });
      }

      // Create nonce from latest ethereum block number & ethereum address hashed together
      const blockNumber = await getBlockNumber(web3Config, {
        chainId: 1,
      });
      const nonce = keccak256(
        encodeAbiParameters(
          [
            { name: "blockNumber", type: "uint256" },
            { name: "userAddress", type: "address" },
          ],
          [blockNumber, address]
        )
      );

      // Create message
      const d = new Date();
      d.setMinutes(d.getMinutes() + 5);
      const message = createSiweMessage({
        address,
        chainId: 1,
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
      onClick={() => openCkModal(true)}
      className="rounded-lg tl-siwe-connect-button"
    >
      Connect Wallet
    </Button>
  );
};

export const SignInWithEthereum = ({
  siteName,
  termsUrl,
}: {
  siteName: string;
  termsUrl: string;
}) => {
  return (
    <Component>
      <SignInWithEthereumComponent siteName={siteName} termsUrl={termsUrl} />
    </Component>
  );
};
