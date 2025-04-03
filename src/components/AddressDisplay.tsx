import { abbreviateAddress } from "@/lib/utils";
import { isAddress } from "viem";
import { mainnet } from "wagmi/chains";
import { useEnsName } from "wagmi";

export const AddressDisplay = ({ address }: { address: string }) => {
  console.log(address);
  const { data: ensName } = useEnsName({
    address: isAddress(address.toLowerCase())
      ? (address as `0x${string}`)
      : undefined,
    chainId: mainnet.id,
  });

  return (
    <a
      href={`https://etherscan.io/address/${address}`}
      target="_blank"
      rel="noreferrer noopener"
      className="underline-offset-2 hover:underline tl-address-display"
    >
      {ensName || abbreviateAddress(address)}
    </a>
  );
};
