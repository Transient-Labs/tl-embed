import { TLConfig } from "./types";

// @ts-ignore
export const config: TLConfig | undefined = window.tlConfig;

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