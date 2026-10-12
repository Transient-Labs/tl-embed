import "../index.css";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  WagmiProvider,
  createConfig,
  http,
  useAccount,
  useConnect,
  useDisconnect,
} from "wagmi";
import { baseSepolia, sepolia } from "wagmi/chains";
import { injected } from "wagmi/connectors";
import { TLProvider } from "@/components/TLProvider";
import { MintPage1155 } from "@/embeds/MintPage1155";

// Stand-in for a host app's own wagmi setup (no ConnectKit)
const hostConfig = createConfig({
  chains: [baseSepolia, sepolia],
  connectors: [injected()],
  transports: {
    [baseSepolia.id]: http("https://base-sepolia-rpc.publicnode.com"),
    [sepolia.id]: http("https://ethereum-sepolia-rpc.publicnode.com"),
  },
});
const hostQueryClient = new QueryClient();

const HostApp = () => {
  const { address } = useAccount();
  const { connect } = useConnect();
  const { disconnect } = useDisconnect();
  const connectWallet = () => connect({ connector: injected() });

  return (
    <TLProvider config={{ testnet: true }} onConnectWallet={connectWallet}>
      <div style={{ display: "flex", gap: "1rem", marginBottom: "1rem" }}>
        <span id="host-account">Host account: {address ?? "not connected"}</span>
        <button onClick={address ? () => disconnect() : connectWallet}>
          {address ? "Disconnect" : "Host connect"}
        </button>
      </div>
      <MintPage1155
        chainId={84532}
        contractAddress="0x281e394377948d7e2c53efdde99c6f79b5cd245a"
        tokenId={1}
        mintContractAddress="0x32953d7ae37b05075b88c34e800ae80c1cb1b794"
        allowlistUrl=""
        slug=""
        refreshInterval={6000}
      />
    </TLProvider>
  );
};

createRoot(document.getElementById("root")!).render(
  <WagmiProvider config={hostConfig}>
    <QueryClientProvider client={hostQueryClient}>
      <HostApp />
    </QueryClientProvider>
  </WagmiProvider>,
);
