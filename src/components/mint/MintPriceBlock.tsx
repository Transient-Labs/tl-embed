import { Caption, Title2 } from "@/components/ui/typography";
import { formatUsd } from "@/lib/utils";
import { formatEther } from "viem";

export const MintPriceBlock = ({
  label,
  price,
  protocolFee,
  ethUsd,
}: {
  label: string;
  price: bigint;
  protocolFee: bigint | null; // null hides the mint fee line
  ethUsd: number | null;
}) => {
  const usd =
    ethUsd !== null && price > BigInt(0)
      ? Number(formatEther(price)) * ethUsd
      : null;

  return (
    <div className="flex flex-col gap-y-2 tl-mint-middle-left-section">
      <Caption className="uppercase text-muted-foreground tl-mint-price-caption">
        {label}
      </Caption>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 tl-mint-price-row">
        <Title2 className="tl-mint-price">{formatEther(price)} ETH</Title2>
        {usd !== null && (
          <span className="rounded-full border-(length:--border-width) border-input bg-muted px-2 py-0.5 text-xs text-muted-foreground tl-mint-usd-price">
            ~{formatUsd(usd)}
          </span>
        )}
      </div>
      {protocolFee !== null && (
        <Caption className="uppercase text-muted-foreground tl-mint-protocol-fee-caption">
          + {formatEther(protocolFee)} ETH mint fee
        </Caption>
      )}
    </div>
  );
};
