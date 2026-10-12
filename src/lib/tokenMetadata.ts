import { Address, parseAbi } from "viem";
import { Config } from "wagmi";
import { readContract } from "wagmi/actions";
import { uriToUrl } from "./utils";

export type MintedToken = {
  tokenId: number;
  title?: string;
  imageUri?: string;
};

/**
 * Fetch a token's title and image with backoff retry (3 attempts total). Returns just the
 * token id if it never resolves, which the reveal dialogs show as a placeholder card.
 */
export async function fetchTokenMetadata(
  web3Config: Config,
  {
    chainId,
    contractAddress,
    tokenId,
    standard,
  }: {
    chainId: number;
    contractAddress: string;
    tokenId: number;
    standard: "erc721" | "erc1155";
  },
): Promise<MintedToken> {
  const delays = [5000, 10_000]; // backoff before retries
  for (let attempt = 0; attempt <= delays.length; attempt++) {
    try {
      const uri =
        standard === "erc721"
          ? await readContract(web3Config, {
              address: contractAddress as Address,
              abi: parseAbi([
                "function tokenURI(uint256 tokenId) external view returns (string memory)",
              ]),
              functionName: "tokenURI",
              args: [BigInt(tokenId)],
              chainId,
            })
          : await readContract(web3Config, {
              address: contractAddress as Address,
              abi: parseAbi([
                "function uri(uint256 tokenId) external view returns (string memory)",
              ]),
              functionName: "uri",
              args: [BigInt(tokenId)],
              chainId,
            });

      const r = await fetch(uriToUrl(uri));

      if (r.ok) {
        const data: any = await r.json();
        const imageUri = typeof data.image === "string" ? data.image : "";
        if (imageUri) {
          return {
            tokenId,
            title:
              typeof data.name === "string" ? data.name : `Token #${tokenId}`,
            imageUri,
          };
        }
      }
    } catch {
      // fall through to retry / final placeholder
    }

    if (attempt < delays.length) {
      await new Promise((res) => setTimeout(res, delays[attempt]));
    }
  }

  return { tokenId };
}
