import { Log } from "viem";
import { Address, Listing, WalletStatus } from "./types";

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

export function triggerWalletStatusChangeEvent(data: WalletStatus) {
  const event = new CustomEvent('tl-wallet-status-change', {
    detail: data,
  });
  document.dispatchEvent(event);
}

export function triggerMint721Event(data: { sender: Address, chainId: number, contractAddress: Address, logs: Log[] }) {
  const event = new CustomEvent('tl-mint-721', { detail: data });
  document.dispatchEvent(event);
}

export function triggerMint1155Event(data: { sender: Address, chainId: number, contractAddress: Address, tokenId: number }) {
  const event = new CustomEvent('tl-mint-1155', { detail: data });
  document.dispatchEvent(event);
}

export function triggerSiweEvent(data: { message: string, signature: string }) {
  const event = new CustomEvent('tl-siwe', { detail: data });
  document.dispatchEvent(event);
}

export function triggerSNRERC1155TLRaffleEntry(data: {
  sender: Address,
  chainId: number,
  raffleContractAddress: Address,
}) {
  const event = new CustomEvent('tl-snr-erc1155tl-raffle-entry', { detail: data });
  document.dispatchEvent(event);
}

export function triggerSNRERC1155TLRaffleClaim(data: {
  sender: Address,
  chainId: number,
  raffleContractAddress: Address,
  isWinner: boolean
}) {
  const event = new CustomEvent('tl-snr-erc1155tl-raffle-claim', { detail: data });
  document.dispatchEvent(event);
}

export function triggerSNRCurrencyRedemption(data: {
  sender: Address,
  chainId: number,
  contractAddress: Address,
  numRedemptions: number
}) {
  const event = new CustomEvent('tl-snr-currency-redemption', { detail: data });
  document.dispatchEvent(event);
}

export function triggerSNRERC1155TLRedemption(data: {
  sender: Address,
  chainId: number,
  contractAddress: Address,
  numRedemptions: number,
}) {
  const event = new CustomEvent('tl-snr-erc1155tl-redemption', { detail: data });
  document.dispatchEvent(event);
}

export function triggerSNRERC721TLRedemption(data: {
  sender: Address,
  chainId: number,
  contractAddress: Address,
  numRedemptions: number,
  logs: Log[]
}) {
  const event = new CustomEvent('tl-snr-erc721tl-redemption', { detail: data });
  document.dispatchEvent(event);
}
