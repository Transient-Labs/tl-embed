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