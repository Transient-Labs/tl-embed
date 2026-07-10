import { QueryClient } from "@tanstack/react-query";
import { RpcPollingRegistry } from "./rpcPolling";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
    },
  },
});

export const rpcPollingRegistry = new RpcPollingRegistry(queryClient);

