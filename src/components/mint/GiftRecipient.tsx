import { Input } from "@/components/ui/input";
import { Caption } from "@/components/ui/typography";
import { ChevronDownIcon, GiftIcon } from "lucide-react";
import { useState } from "react";
import { Address, isAddress } from "viem";

export const GiftRecipient = ({
  onRecipientChange,
}: {
  onRecipientChange: (recipient: Address | null, invalid: boolean) => void;
}) => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const invalid = input.length > 0 && !isAddress(input.toLowerCase());

  function handleChange(value: string) {
    const trimmed = value.trim();
    const valid = trimmed.length > 0 && isAddress(trimmed.toLowerCase());
    setInput(trimmed);
    onRecipientChange(valid ? (trimmed as Address) : null, !!trimmed && !valid);
  }

  return (
    <div className="flex flex-col gap-y-3 border-b-(length:--border-width) border-input pb-4 tl-mint-gift-section">
      <button
        type="button"
        className="flex w-full cursor-pointer items-center justify-between tl-mint-gift-toggle"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <Caption className="flex items-center gap-x-2 uppercase text-muted-foreground tl-mint-gift-caption">
          Delegate or gift
          <GiftIcon className="size-4 tl-mint-gift-icon" />
        </Caption>
        <Caption className="flex items-center gap-x-1 uppercase text-muted-foreground tl-mint-gift-optional">
          Optional
          <ChevronDownIcon
            className={`size-4 transition-transform ${open ? "rotate-180" : ""} tl-mint-gift-chevron`}
          />
        </Caption>
      </button>
      {open && (
        <div className="flex flex-col gap-y-2 tl-mint-gift-input-group">
          <Input
            type="text"
            placeholder="Recipient address 0x..."
            value={input}
            aria-invalid={invalid}
            onChange={(e) => handleChange(e.target.value)}
            className="tl-mint-recipient-input"
          />
          {invalid && (
            <Caption className="text-destructive tl-mint-gift-error">
              Invalid address
            </Caption>
          )}
        </div>
      )}
    </div>
  );
};
