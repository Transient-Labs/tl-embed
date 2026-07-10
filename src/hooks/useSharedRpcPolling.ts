import { useIsNearViewport } from "@/components/RpcViewport";
import { rpcPollingRegistry } from "@/lib/queryClient";
import { hashKey, type QueryKey } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

export const useSharedRpcPolling = (
  queryKey: QueryKey,
  refreshInterval: number,
  enabled = true,
) => {
  const isNearViewport = useIsNearViewport();
  const active = isNearViewport && enabled;
  const activeRef = useRef(active);
  const queryHash = hashKey(queryKey);
  const stableQuery = useRef({ queryHash, queryKey });
  if (stableQuery.current.queryHash !== queryHash) {
    stableQuery.current = { queryHash, queryKey };
  }
  const subscriptionRef = useRef<
    ReturnType<typeof rpcPollingRegistry.subscribe> | undefined
  >(undefined);

  useEffect(() => {
    const subscription = rpcPollingRegistry.subscribe(
      stableQuery.current.queryKey,
      refreshInterval,
      activeRef.current,
    );
    subscriptionRef.current = subscription;

    return () => {
      subscription.unsubscribe();
      subscriptionRef.current = undefined;
    };
  }, [queryHash, refreshInterval]);

  useEffect(() => {
    activeRef.current = active;
    subscriptionRef.current?.setActive(active);
  }, [active]);
};
