import { errorMessage } from "@/lib/utils";
import { useCallback, useRef, useState } from "react";

export type TxStatus =
  | { state: "idle" }
  | { state: "busy"; action: string; message: string }
  | { state: "success"; action: string; message: string }
  | { state: "error"; action: string; message: string };

const IDLE: TxStatus = { state: "idle" };

/**
 * Transaction feedback shown inline: progress on the action button (`TxButtonLabel`)
 * and the result in a reserved slot below it (`TxStatusSlot`). A result stays until
 * the next transaction starts or `reset` is called.
 */
export function useTxStatus() {
  const [status, setStatus] = useState<TxStatus>(IDLE);
  // Bumped on every start/reset so updates from an older run are ignored
  const runId = useRef(0);

  const start = useCallback((action = "default") => {
    const id = ++runId.current;
    const update = (next: TxStatus) => {
      if (runId.current === id) setStatus(next);
    };
    update({ state: "busy", action, message: "Confirm in your wallet" });

    return {
      pending: (message = "Transaction pending...") =>
        update({ state: "busy", action, message }),
      success: (message: string) =>
        update({ state: "success", action, message }),
      error: (e: unknown) => {
        const message = errorMessage(e);
        update(message ? { state: "error", action, message } : IDLE);
      },
    };
  }, []);

  const showSuccess = useCallback((message: string, action = "default") => {
    runId.current++;
    setStatus({ state: "success", action, message });
  }, []);

  const showError = useCallback((message: string, action = "default") => {
    runId.current++;
    setStatus({ state: "error", action, message });
  }, []);

  const reset = useCallback(() => {
    runId.current++;
    setStatus(IDLE);
  }, []);

  return {
    status,
    busy: status.state === "busy",
    start,
    showSuccess,
    showError,
    reset,
  };
}
