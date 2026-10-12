import { Input } from "@/components/ui/input";
import { Caption } from "@/components/ui/typography";
import { resolveEnsName, toEnsName } from "@/lib/ens";
import { abbreviateAddress } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { ChevronDownIcon, GiftIcon } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Address, isAddress } from "viem";
import { useConfig } from "wagmi";

/**
 * - `none`: nothing entered, mint to the connected wallet
 * - `valid`: mint to the entered (or ENS-resolved) address
 * - `resolving`: an ENS name is being looked up, minting waits
 * - `invalid`: not an address or a name that resolves, minting is blocked
 */
export type GiftRecipientStatus = "none" | "valid" | "resolving" | "invalid";

export const GiftRecipient = ({
  onRecipientChange,
}: {
  onRecipientChange: (
    recipient: Address | null,
    status: GiftRecipientStatus,
  ) => void;
}) => {
  const web3Config = useConfig();
  const [open, setOpen] = useState(false);
  const contentId = useId();
  const [input, setInput] = useState("");

  const isHexAddress = input.length > 0 && isAddress(input.toLowerCase());
  const ensName = isHexAddress ? null : toEnsName(input);

  // Wait for typing to pause before looking a name up
  const [debouncedName, setDebouncedName] = useState<string | null>(null);
  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedName(ensName), 400);
    return () => clearTimeout(timeout);
  }, [ensName]);

  const {
    data: ensAddress,
    isFetching: ensFetching,
    isError: ensError,
  } = useQuery({
    queryKey: ["ens", "address", debouncedName],
    queryFn: () => resolveEnsName(web3Config, debouncedName!),
    enabled: !!debouncedName,
    staleTime: 5 * 60_000,
    retry: 1,
  });

  let recipient: Address | null = null;
  let status: GiftRecipientStatus;
  if (input.length === 0) {
    status = "none";
  } else if (isHexAddress) {
    recipient = input as Address;
    status = "valid";
  } else if (!ensName) {
    status = "invalid";
  } else if (debouncedName !== ensName || ensFetching) {
    status = "resolving";
  } else if (ensAddress) {
    recipient = ensAddress;
    status = "valid";
  } else {
    status = "invalid";
  }

  const onRecipientChangeRef = useRef(onRecipientChange);
  onRecipientChangeRef.current = onRecipientChange;
  useEffect(() => {
    onRecipientChangeRef.current(recipient, status);
  }, [recipient, status]);

  // One reserved line under the input, so typing never shifts the layout
  const hint =
    status === "resolving"
      ? { text: `Looking up ${ensName}...`, error: false }
      : status === "valid" && ensName
        ? { text: `${ensName} → ${abbreviateAddress(recipient!)}`, error: false }
        : status === "invalid"
          ? {
              text: ensError
                ? `Couldn't look up ${ensName}, please try again`
                : ensName
                  ? `No address found for ${ensName}`
                  : "Enter a valid address or ENS name",
              error: true,
            }
          : null;

  return (
    <div className="flex flex-col border-b-(length:--border-width) border-input pb-4 tl-mint-gift-section">
      <button
        type="button"
        className="flex w-full cursor-pointer items-center justify-between tl-mint-gift-toggle"
        aria-expanded={open}
        aria-controls={contentId}
        onClick={() => setOpen((prev) => !prev)}
      >
        <Caption className="flex items-center gap-x-2 uppercase text-muted-foreground tl-mint-gift-caption">
          Delegate or gift
          <GiftIcon className="size-4 tl-mint-gift-icon" />
        </Caption>
        <Caption className="flex items-center gap-x-1 uppercase text-muted-foreground tl-mint-gift-optional">
          Optional
          <ChevronDownIcon
            className={`size-4 transition-transform duration-200 ease-out motion-reduce:transition-none ${open ? "rotate-180" : ""} tl-mint-gift-chevron`}
          />
        </Caption>
      </button>
      {/* Stays mounted so it can animate: grid rows 0fr -> 1fr animates to the content's
          height. inert keeps the hidden input out of the tab order. */}
      <div
        id={contentId}
        inert={!open}
        className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none ${
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        } tl-mint-gift-content`}
      >
        {/* -mx-1/px-1 leaves room for the input's focus ring inside the clip */}
        <div className="min-h-0 overflow-hidden -mx-1">
          <div className="flex flex-col gap-y-2 px-1 pt-3 tl-mint-gift-input-group">
            <Input
              type="text"
              placeholder="Address 0x... or ENS name"
              value={input}
              aria-invalid={status === "invalid"}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              onChange={(e) => setInput(e.target.value.trim())}
              className="placeholder:text-sm tl-mint-recipient-input"
            />
            <div className="min-h-4 flex items-center" aria-live="polite">
              {hint && (
                <Caption
                  className={
                    hint.error
                      ? "text-destructive truncate tl-mint-gift-error"
                      : "text-muted-foreground truncate tl-mint-gift-ens-hint"
                  }
                >
                  {hint.text}
                </Caption>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
