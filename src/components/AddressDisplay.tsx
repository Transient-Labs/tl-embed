import { abbreviateAddress } from "@/lib/utils";
import { isAddress } from "viem";
import { mainnet } from "wagmi/chains";
import { useEnsName } from "wagmi";

export const AddressDisplay = ({
  address,
}: {
  address: string;
  linkToCollectionPage?: boolean;
}) => {
  const { data: ensName } = useEnsName({
    address: isAddress(address.toLowerCase())
      ? (address as `0x${string}`)
      : undefined,
    chainId: mainnet.id,
  });

  return ensName || abbreviateAddress(address);
};
