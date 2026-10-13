import type { QueryKey } from "@tanstack/react-query";

const addressKey = (address?: string) => address?.toLowerCase() ?? null;

export const rpcQueryKeys = {
  auction: {
    listing: (
      chainId: number,
      contractAddress: string,
      tokenId: number,
      auctionHouseAddress: string,
    ) =>
      [
        "rpc",
        "auction",
        "listing",
        chainId,
        addressKey(auctionHouseAddress),
        addressKey(contractAddress),
        tokenId,
      ] as const,
    nextBid: (
      chainId: number,
      contractAddress: string,
      tokenId: number,
      auctionHouseAddress: string,
    ) =>
      [
        "rpc",
        "auction",
        "next-bid",
        chainId,
        addressKey(auctionHouseAddress),
        addressKey(contractAddress),
        tokenId,
      ] as const,
    owner: (chainId: number, contractAddress: string, tokenId: number) =>
      [
        "rpc",
        "auction",
        "owner",
        chainId,
        addressKey(contractAddress),
        tokenId,
      ] as const,
    history: (
      chainId: number,
      contractAddress: string,
      tokenId: number,
      auctionHouseAddress: string,
    ) =>
      [
        "rpc",
        "auction",
        "history",
        chainId,
        addressKey(auctionHouseAddress),
        addressKey(contractAddress),
        tokenId,
      ] as const,
  },
  mint: {
    stack721: (
      chainId: number,
      contractAddress: string,
      mintContractAddress: string,
    ) =>
      [
        "rpc",
        "mint",
        "erc721",
        "stack",
        chainId,
        addressKey(mintContractAddress),
        addressKey(contractAddress),
      ] as const,
    stack1155: (
      chainId: number,
      contractAddress: string,
      tokenId: number,
      mintContractAddress: string,
    ) =>
      [
        "rpc",
        "mint",
        "erc1155",
        "stack",
        chainId,
        addressKey(mintContractAddress),
        addressKey(contractAddress),
        tokenId,
      ] as const,
    numberMinted721: (
      chainId: number,
      contractAddress: string,
      mintContractAddress: string,
      recipient?: string,
    ) =>
      [
        "rpc",
        "mint",
        "erc721",
        "numberMinted",
        chainId,
        addressKey(mintContractAddress),
        addressKey(contractAddress),
        addressKey(recipient),
      ] as const,
    numberMinted1155: (
      chainId: number,
      contractAddress: string,
      tokenId: number,
      mintContractAddress: string,
      recipient?: string,
    ) =>
      [
        "rpc",
        "mint",
        "erc1155",
        "numberMinted",
        chainId,
        addressKey(mintContractAddress),
        addressKey(contractAddress),
        tokenId,
        addressKey(recipient),
      ] as const,
  },
  redemption: (
    type: "currency" | "erc1155tl" | "erc721tl",
    chainId: number,
    contractAddress: string,
    inputContractAddress?: string,
    inputTokenId?: number,
  ) =>
    [
      "rpc",
      "redemption",
      type,
      chainId,
      addressKey(contractAddress),
      addressKey(inputContractAddress),
      inputTokenId ?? null,
    ] as const,
  raffle: {
    details: (chainId: number, raffleContractAddress: string) =>
      [
        "rpc",
        "raffle",
        "details",
        chainId,
        addressKey(raffleContractAddress),
      ] as const,
    userEntry: (
      chainId: number,
      raffleContractAddress: string,
      userAddress?: string,
    ) =>
      [
        "rpc",
        "raffle",
        "user-entry",
        chainId,
        addressKey(raffleContractAddress),
        addressKey(userAddress),
      ] as const,
  },
  inputBalance: (
    chainId: number,
    inputContractAddress?: string,
    inputTokenId?: bigint | number,
    userAddress?: string,
  ) =>
    [
      "rpc",
      "input-balance",
      chainId,
      addressKey(inputContractAddress),
      inputTokenId?.toString() ?? null,
      addressKey(userAddress),
    ] as const,
  currencyMetadata: (chainId: number, currencyAddress?: string) =>
    [
      "rpc",
      "currency-metadata",
      chainId,
      addressKey(currencyAddress),
    ] as const,
} satisfies Record<string, unknown>;

export type RpcQueryKey = QueryKey;

