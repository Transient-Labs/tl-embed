import { describe, expect, test } from "bun:test";
import type { QueryClient, QueryKey } from "@tanstack/react-query";
import {
  normalizeRpcPollingInterval,
  RpcPollingRegistry,
  type PollingEnvironment,
} from "../src/lib/rpcPolling";
import { rpcQueryKeys } from "../src/lib/rpcQueryKeys";

type TimerId = ReturnType<typeof globalThis.setInterval>;

const createHarness = () => {
  const refetches: QueryKey[] = [];
  const timers = new Map<number, () => void>();
  const timerIntervals = new Map<TimerId, number>();
  let nextTimer = 1;
  let visible = true;

  const queryClient = {
    refetchQueries: ({ queryKey }: { queryKey: QueryKey }) => {
      refetches.push(queryKey);
      return Promise.resolve();
    },
  } as unknown as QueryClient;

  const environment: PollingEnvironment = {
    setInterval: (callback, interval) => {
      const timer = nextTimer++ as TimerId;
      timers.set(interval, callback);
      timerIntervals.set(timer, interval);
      return timer;
    },
    clearInterval: (timer) => {
      const interval = timerIntervals.get(timer);
      if (interval !== undefined) timers.delete(interval);
      timerIntervals.delete(timer);
    },
    isDocumentVisible: () => visible,
  };

  return {
    registry: new RpcPollingRegistry(queryClient, environment),
    refetches,
    timers,
    setVisible: (nextVisible: boolean) => {
      visible = nextVisible;
    },
  };
};

describe("RpcPollingRegistry", () => {
  test("normalizes intervals to a one-second minimum", () => {
    expect(normalizeRpcPollingInterval(100)).toBe(1_000);
    expect(normalizeRpcPollingInterval(4_000)).toBe(4_000);
    expect(normalizeRpcPollingInterval(Number.NaN)).toBe(1_000);
  });

  test("shares one timer and deduplicates identical query keys", () => {
    const harness = createHarness();
    const key = ["rpc", "auction", 1] as const;
    harness.registry.subscribe(key, 4_000, true);
    harness.registry.subscribe(key, 4_000, true);

    expect([...harness.timers.keys()]).toEqual([4_000]);
    harness.timers.get(4_000)?.();
    expect(harness.refetches).toEqual([key]);
  });

  test("uses the shortest interval requested for a shared query", () => {
    const harness = createHarness();
    const key = ["rpc", "auction", 1] as const;
    const slower = harness.registry.subscribe(key, 5_000, true);
    const faster = harness.registry.subscribe(key, 2_000, true);

    expect([...harness.timers.keys()]).toEqual([2_000]);
    faster.unsubscribe();
    expect([...harness.timers.keys()]).toEqual([5_000]);
    slower.unsubscribe();
    expect(harness.timers.size).toBe(0);
  });

  test("skips hidden-document ticks and does not refetch on focus alone", () => {
    const harness = createHarness();
    const key = ["rpc", "auction", 1] as const;
    harness.registry.subscribe(key, 4_000, true);
    harness.setVisible(false);
    harness.timers.get(4_000)?.();
    harness.setVisible(true);

    expect(harness.refetches).toEqual([]);
    harness.timers.get(4_000)?.();
    expect(harness.refetches).toEqual([key]);
  });

  test("refetches once when an entirely offscreen query becomes visible", () => {
    const harness = createHarness();
    const key = ["rpc", "auction", 1] as const;
    const subscription = harness.registry.subscribe(key, 4_000, false);

    expect(harness.timers.size).toBe(0);
    subscription.setActive(true);
    expect(harness.refetches).toEqual([key]);
    expect([...harness.timers.keys()]).toEqual([4_000]);
  });

  test("keeps a shared query active while any observer is visible", () => {
    const harness = createHarness();
    const key = ["rpc", "auction", 1] as const;
    harness.registry.subscribe(key, 4_000, true);
    const offscreen = harness.registry.subscribe(key, 4_000, false);
    offscreen.setActive(true);

    expect(harness.refetches).toEqual([]);
    harness.timers.get(4_000)?.();
    expect(harness.refetches).toEqual([key]);
  });
});

describe("rpcQueryKeys", () => {
  test("normalizes addresses and shares identical auction keys", () => {
    expect(
      rpcQueryKeys.auction.listing(1, "0xABCD", 7, "0xDEF0"),
    ).toEqual(rpcQueryKeys.auction.listing(1, "0xabcd", 7, "0xdef0"));
  });

  test("separates NFT types and input-token configurations", () => {
    const erc721 = rpcQueryKeys.mint.stack721(1, "0x1", "0x2");
    const erc1155 = rpcQueryKeys.mint.stack1155(1, "0x1", 0, "0x2");
    expect(erc721).not.toEqual(erc1155);

    const firstInput = rpcQueryKeys.redemption(
      "erc1155tl",
      1,
      "0x1",
      "0x2",
      1,
    );
    const secondInput = rpcQueryKeys.redemption(
      "erc1155tl",
      1,
      "0x1",
      "0x2",
      2,
    );
    expect(firstInput).not.toEqual(secondInput);
  });
});
