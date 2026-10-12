import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Caption } from "@/components/ui/typography";
import { PayChain } from "@/lib/relay";
import { formatEthDisplay } from "@/lib/utils";
import type { Execute } from "@relayprotocol/relay-sdk";
import { CheckIcon } from "lucide-react";
import { ChainIcon } from "@/components/mint/ChainIcon";

export const PayOnSelect = ({
  chains,
  payChainId,
  onPayChainChange,
  destinationChainId,
  isCrossChain,
  quote,
  quoteLoading,
  quoteError,
  disabled,
}: {
  chains: PayChain[];
  payChainId: number;
  onPayChainChange: (chainId: number) => void;
  destinationChainId: number;
  isCrossChain: boolean;
  quote?: Execute;
  quoteLoading: boolean;
  quoteError: Error | null;
  disabled?: boolean;
}) => {
  const selected = chains.find((chain) => chain.id === payChainId);

  // Everything paid on the origin chain beyond what's delivered to the mint
  const amountIn = quote?.details?.currencyIn?.amount;
  const amountOut = quote?.details?.currencyOut?.amount;
  const bridgeFee =
    amountIn && amountOut ? BigInt(amountIn) - BigInt(amountOut) : null;
  const quoteMessage = !isCrossChain
    ? "No bridge fee"
    : quoteError
      ? quoteError.message
      : quoteLoading || bridgeFee === null
        ? "Fetching quote..."
        : `Bridge fee: ${formatEthDisplay(bridgeFee, 6)} ETH`;

  return (
    <div className="flex flex-col gap-y-2 tl-mint-pay-on-section">
      <Caption className="uppercase text-muted-foreground tl-mint-pay-on-caption">
        Pay on
      </Caption>
      <Select
        value={payChainId.toString()}
        onValueChange={(value) => onPayChainChange(Number(value))}
        disabled={disabled || chains.length <= 1}
      >
        <SelectTrigger className="h-12 tl-mint-pay-on-trigger">
          <SelectValue className="tl-mint-pay-on-value">
            <ChainIcon
              name={selected?.name}
              iconUrl={selected?.iconUrl}
              className="tl-mint-pay-on-chain-icon"
            />
            <span className="text-base tl-mint-pay-on-chain-name">
              {selected?.name ?? "Loading..."}
            </span>
            {payChainId === destinationChainId && (
              <CheckIcon className="size-4 text-primary tl-mint-pay-on-native-check" />
            )}
          </SelectValue>
        </SelectTrigger>
        <SelectContent className="tl-mint-pay-on-content">
          {chains.map((chain) => (
            <SelectItem
              key={chain.id}
              value={chain.id.toString()}
              className="tl-mint-pay-on-item"
            >
              <ChainIcon
                name={chain.name}
                iconUrl={chain.iconUrl}
                className="tl-mint-pay-on-chain-icon"
              />
              <span className="tl-mint-pay-on-chain-name">{chain.name}</span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {/* Always rendered on one line so switching chains doesn't shift the layout */}
      <div title={quoteMessage} className="min-w-0">
        <Caption className="text-muted-foreground leading-normal truncate tl-mint-pay-on-quote">
          {quoteMessage}
        </Caption>
      </div>
    </div>
  );
};
