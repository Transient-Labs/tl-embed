import { TLConfig } from "./types";

// Set by TLProvider when the components run inside a host app; standalone embeds read window.tlConfig.
// Read lazily so importing this module doesn't touch window (e.g. during server rendering).
let configOverride: TLConfig | undefined;

export function setConfig(next: TLConfig | undefined) {
  configOverride = next;
}

export function getConfig(): TLConfig | undefined {
  if (configOverride) return configOverride;
  return typeof window === "undefined" ? undefined : window.tlConfig;
}

export function isTestnetMode() {
  return getConfig()?.testnet ?? false;
}


export const knownPhrases = [
  {
    phrase: "User rejected the request",
    message: "",
  },
  {
    phrase:
      "The total cost (gas * gas fee + value) of executing this transaction exceeds the balance of the account",
    message: "Insufficient funds",
  },
];

export const ERC721_TRANSFER = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
export const ERC1155_SINGLE_TRANSFER = '0xc3d58168c5ae7397731d063d5bbf3d657854427343f4c083240f7aacaa2d0f62';
