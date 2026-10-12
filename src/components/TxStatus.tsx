import { ReactNode } from "react";
import { CircleCheckIcon, LoaderCircleIcon } from "lucide-react";
import { TxStatus } from "@/hooks/useTxStatus";
import { cn } from "@/lib/utils";

/**
 * Button content that shows transaction progress without resizing the button: the idle
 * label keeps its space (hidden) and the spinner + message overlay it. The button needs
 * `relative` positioning.
 */
export const TxButtonLabel = ({
  status,
  action = "default",
  compact = false,
  errorLabel,
  children,
}: {
  status: TxStatus;
  action?: string;
  // Spinner only, for buttons too narrow for the message (pair with `TxStatusSlot showBusy`)
  compact?: boolean;
  // Shown in place of the label on error, for buttons without a status slot
  errorLabel?: ReactNode;
  children: ReactNode;
}) => {
  const busy = status.state === "busy" && status.action === action;
  const failed =
    !!errorLabel && status.state === "error" && status.action === action;

  return (
    <>
      <span className={cn((busy || failed) && "invisible")}>{children}</span>
      {busy && (
        <span className="absolute inset-0 flex items-center justify-center gap-2 px-3 min-w-0 tl-tx-button-progress">
          <LoaderCircleIcon className="animate-spin shrink-0 tl-tx-button-spinner" />
          {!compact && <span className="truncate">{status.message}</span>}
        </span>
      )}
      {failed && (
        <span className="absolute inset-0 flex items-center justify-center px-3 min-w-0 tl-tx-button-error">
          <span className="truncate">{errorLabel}</span>
        </span>
      )}
    </>
  );
};

/**
 * A slot under the action button(s) that always reserves one line, so results never push
 * content down. Shows the transaction result, otherwise `fallback` (e.g. why the action
 * is disabled).
 */
export const TxStatusSlot = ({
  status,
  fallback,
  showBusy = false,
  className,
}: {
  status: TxStatus;
  fallback?: ReactNode;
  // Also show progress messages, for when the button only shows a spinner
  showBusy?: boolean;
  className?: string;
}) => {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "min-h-4 flex flex-col justify-center",
        className,
        "tl-tx-status",
      )}
    >
      {status.state === "success" ? (
        <p className="flex items-center justify-center gap-x-1.5 text-xs leading-4 font-medium text-foreground text-center tl-tx-status-success">
          <CircleCheckIcon className="size-3.5 shrink-0" />
          {status.message}
        </p>
      ) : status.state === "error" ? (
        <p
          title={status.message}
          className="text-xs leading-4 font-medium text-destructive text-center line-clamp-2 break-words tl-tx-status-error"
        >
          {status.message}
        </p>
      ) : status.state === "busy" && showBusy ? (
        <p className="text-xs leading-4 font-medium text-muted-foreground text-center truncate tl-tx-status-busy">
          {status.message}
        </p>
      ) : (
        fallback
      )}
    </div>
  );
};
