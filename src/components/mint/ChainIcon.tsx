import { cn } from "@/lib/utils";
import { useState } from "react";

export const ChainIcon = ({
  name,
  iconUrl,
  className,
}: {
  name?: string;
  iconUrl?: string;
  className?: string;
}) => {
  const [failed, setFailed] = useState(false);

  return iconUrl && !failed ? (
    <img
      src={iconUrl}
      alt=""
      onError={() => setFailed(true)}
      className={cn(
        "size-5 rounded-full object-contain",
        className,
        "tl-chain-icon",
      )}
    />
  ) : (
    <span
      className={cn(
        "flex size-5 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-muted-foreground",
        className,
        "tl-chain-icon",
      )}
    >
      {name?.charAt(0) ?? "?"}
    </span>
  );
};
