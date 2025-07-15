import "./index.css";
import { ConnectButton } from "./embeds/ConnectButton.tsx";
import r2wc from "@r2wc/react-to-web-component";
import { Auction } from "./embeds/Auction.tsx";
import { MintPage721 } from "./embeds/MintPage721.tsx";
import { SignInWithEthereum } from "./embeds/SignInWithEthereum.tsx";

const WebConnectButton = r2wc(ConnectButton, {
  props: {
    variant: "string",
  },
});
const WebSiweButton = r2wc(SignInWithEthereum, {
  props: {
    siteName: "string",
    termsUrl: "string",
  },
});

const WebAuction = r2wc(Auction, {
  props: {
    chainId: "number",
    contractAddress: "string",
    tokenId: "number",
    auctionHouseAddress: "string",
    refreshInterval: "number",
    viewOnTransient: "boolean",
  },
});

const WebMintPage721 = r2wc(MintPage721, {
  props: {
    chainId: "number",
    contractAddress: "string",
    mintContractAddress: "string",
    allowlistUrl: "string",
    slug: "string",
    refreshInterval: "number",
    viewOnTransient: "boolean",
  },
});

customElements.define("tl-connect-button", WebConnectButton);
customElements.define("tl-siwe-button", WebSiweButton);
customElements.define("tl-auction", WebAuction);
customElements.define("tl-mint-page-721", WebMintPage721);
