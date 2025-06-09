import { StandardMerkleTree } from '@openzeppelin/merkle-tree';
import { encodeAbiParameters, keccak256 } from 'viem';
import { AllowlistInfo } from './types';

export async function getAllowlistMerkleTree(url: string): Promise<StandardMerkleTree<string[]> | null> {
  const response = await fetch(url);
  if (response.status !== 200) {
    return null;
  }

  const data = await response.json();
  const merkleTree = StandardMerkleTree.load(data);

  return merkleTree;
}

export function getAllowlistInfo(
  merkleTree: StandardMerkleTree<string[]>,
  recipient: `0x${string}`,
): AllowlistInfo {
  // hash address
  const hashedAddress = keccak256(
    encodeAbiParameters([{ name: 'a', type: 'address' }], [recipient.toLowerCase() as `0x${string}`]),
  );

  // search merkle tree entries for the address
  const entries = Array.from(merkleTree.entries());
  const entry = entries.find((en) => en[1][0] === hashedAddress);

  if (entry) {
    return {
      onAllowlist: true,
      proof: merkleTree.getProof(entry[0]),
      numCanMint: BigInt(entry[1][1]),
    };
  }
  return {
    onAllowlist: false,
    proof: [],
    numCanMint: BigInt(0),
  };
}