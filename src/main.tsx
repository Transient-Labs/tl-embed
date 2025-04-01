import "./index.css";
import { ConnectButton } from "./embeds/ConnectButton.tsx";
import r2wc from "@r2wc/react-to-web-component";
import { Auction } from "./embeds/Auction.tsx";

const WebConnectButton = r2wc(ConnectButton, {
  props: {
    variant: "string",
  },
});
const WebAuction = r2wc(Auction, {
  props: {
    chainId: "number",
    contractAddress: "string",
    tokenId: "number",
    auctionHouseAddress: "string",
  },
});

customElements.define("tl-connect-button", WebConnectButton);
customElements.define("tl-auction", WebAuction);
