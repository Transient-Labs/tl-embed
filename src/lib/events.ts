import { Address, Listing } from "./types";

export function triggerAuctionBidEvent(data: { sender: Address, chainId: number, contractAddress: Address, tokenId: number, listing?: Listing }) {
  const event = new CustomEvent('tl-auction-bid', {
    detail: data,
  });
  document.dispatchEvent(event);
}

export function triggerBuyNowEvent(data: { sender: Address, chainId: number, contractAddress: Address, tokenId: number, listing?: Listing }) {
  const event = new CustomEvent('tl-buy-now', {
    detail: data,
  });
  document.dispatchEvent(event);
}

export function triggerAuctionSettleEvent(data: { sender: Address, chainId: number, contractAddress: Address, tokenId: number, listing?: Listing }) {
  const event = new CustomEvent('tl-auction-settle', {
    detail: data,
  });
  document.dispatchEvent(event);
}

export function triggerWalletConnectEvent(data: { address: Address }) {
  const event = new CustomEvent('tl-wallet-connect', {
    detail: data,
  });
  document.dispatchEvent(event);
}

export function triggerWalletDisconnectEvent() {
  const event = new CustomEvent('tl-wallet-disconnect');
  document.dispatchEvent(event);
}