import { TLConfig } from "./types";

export const config: TLConfig | undefined = window.tlConfig;
export const isTestnetMode = config?.testnet ?? false;

export const knownPhrases = [
  {
    phrase: "User rejected the request",
    message: "",
  },
  {
    phrase:
      "The total cost (gas * gas fee + value) of executing this transaction exceeds the balance of the account",
    message: "Insufficient funds, please bridge some ETH!",
  },
];

export const ERC721_TRANSFER = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
export const ERC1155_SINGLE_TRANSFER = '0xc3d58168c5ae7397731d063d5bbf3d657854427343f4c083240f7aacaa2d0f62';
