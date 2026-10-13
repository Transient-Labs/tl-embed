import "./index.css";
import r2wc from "@r2wc/react-to-web-component";
import { setStandaloneProvider } from "./components/standaloneProvider.ts";
import { Web3Provider } from "./components/Web3Provider.tsx";
import { ConnectButton } from "./embeds/ConnectButton.tsx";
import { Auction } from "./embeds/Auction.tsx";
import { MintPage721 } from "./embeds/MintPage721.tsx";
import { SignInWithEthereum } from "./embeds/SignInWithEthereum.tsx";
import { SendAndReceiveERC1155TLRaffle } from "./embeds/SendAndReceiveERC1155TLRaffle.tsx";
import { SendAndReceiveCurrency } from "./embeds/SendAndReceiveCurrency.tsx";
import { MintPage1155 } from "./embeds/MintPage1155.tsx";
import { SendAndReceiveERC1155TL } from "./embeds/SendAndReceiveERC1155TL.tsx";
import { SendAndReceiveERC721TL } from "./embeds/SendAndReceiveERC721TL.tsx";

// Web components always run standalone with their own wallet setup
setStandaloneProvider(Web3Provider);

const WebConnectButton = r2wc(ConnectButton, {
  props: {
    variant: "string",
  },
});
const WebSiweButton = r2wc(SignInWithEthereum, {
  props: {
    chainId: "number",
    siteName: "string",
    termsUrl: "string",
    nonceSource: "string",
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
    hideSuccessDialog: "boolean",
    mintedOffset: "number",
  },
});

const WebMintPage1155 = r2wc(MintPage1155, {
  props: {
    chainId: "number",
    contractAddress: "string",
    tokenId: "number",
    mintContractAddress: "string",
    allowlistUrl: "string",
    slug: "string",
    refreshInterval: "number",
    viewOnTransient: "boolean",
    hideSuccessDialog: "boolean",
    mintedOffset: "number",
  },
});

const WebSnRERC1155TLRaffle = r2wc(SendAndReceiveERC1155TLRaffle, {
  props: {
    chainId: "number",
    raffleContractAddress: "string",
    refreshInterval: "number",
  },
});

const WebSnRERC1155TL = r2wc(SendAndReceiveERC1155TL, {
  props: {
    chainId: "number",
    contractAddress: "string",
    inputContractAddress: "string",
    inputTokenId: "number",
    refreshInterval: "number",
  },
});

const WebSnRERC721TL = r2wc(SendAndReceiveERC721TL, {
  props: {
    chainId: "number",
    contractAddress: "string",
    inputContractAddress: "string",
    inputTokenId: "number",
    refreshInterval: "number",
    hideSuccessDialog: "boolean",
  },
});

const WebSNRCurrency = r2wc(SendAndReceiveCurrency, {
  props: {
    chainId: "number",
    contractAddress: "string",
    refreshInterval: "number",
  },
});

customElements.define("tl-connect-button", WebConnectButton);
customElements.define("tl-siwe-button", WebSiweButton);
customElements.define("tl-auction", WebAuction);
customElements.define("tl-mint-page-721", WebMintPage721);
customElements.define("tl-mint-page-1155", WebMintPage1155);
customElements.define("tl-snr-erc1155tl-raffle", WebSnRERC1155TLRaffle);
customElements.define("tl-snr-erc1155tl", WebSnRERC1155TL);
customElements.define("tl-snr-erc721tl", WebSnRERC721TL);
customElements.define("tl-snr-currency", WebSNRCurrency);
