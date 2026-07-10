import { hashKey, type QueryClient, type QueryKey } from "@tanstack/react-query";

type TimerId = ReturnType<typeof globalThis.setInterval>;

export type PollingEnvironment = {
  setInterval: (callback: () => void, interval: number) => TimerId;
  clearInterval: (timer: TimerId) => void;
  isDocumentVisible: () => boolean;
};

type Subscription = {
  id: number;
  queryKey: QueryKey;
  queryHash: string;
  interval: number;
  active: boolean;
};

const defaultEnvironment: PollingEnvironment = {
  setInterval: (callback, interval) => globalThis.setInterval(callback, interval),
  clearInterval: (timer) => globalThis.clearInterval(timer),
  isDocumentVisible: () =>
    typeof document === "undefined" || document.visibilityState === "visible",
};

export const normalizeRpcPollingInterval = (interval: number) =>
  Math.max(1_000, Number.isFinite(interval) ? interval : 1_000);

export class RpcPollingRegistry {
  private nextId = 1;

  private subscriptions = new Map<number, Subscription>();

  private timers = new Map<number, TimerId>();

  constructor(
    private readonly queryClient: QueryClient,
    private readonly environment: PollingEnvironment = defaultEnvironment,
  ) {}

  subscribe(queryKey: QueryKey, interval: number, active: boolean) {
    const subscription: Subscription = {
      id: this.nextId++,
      queryKey,
      queryHash: hashKey(queryKey),
      interval: normalizeRpcPollingInterval(interval),
      active,
    };

    this.subscriptions.set(subscription.id, subscription);
    this.rebuildTimers();

    return {
      setActive: (nextActive: boolean) => {
        const current = this.subscriptions.get(subscription.id);
        if (!current || current.active === nextActive) return;

        const wasQueryActive = this.isQueryActive(current.queryHash);
        current.active = nextActive;
        this.rebuildTimers();

        if (!wasQueryActive && nextActive && this.environment.isDocumentVisible()) {
          void this.queryClient.refetchQueries({
            queryKey: current.queryKey,
            exact: true,
            type: "active",
          });
        }
      },
      unsubscribe: () => {
        this.subscriptions.delete(subscription.id);
        this.rebuildTimers();
      },
    };
  }

  destroy() {
    for (const timer of this.timers.values()) {
      this.environment.clearInterval(timer);
    }
    this.timers.clear();
    this.subscriptions.clear();
  }

  private isQueryActive(queryHash: string) {
    return [...this.subscriptions.values()].some(
      (subscription) =>
        subscription.queryHash === queryHash && subscription.active,
    );
  }

  private activeQueriesByInterval() {
    const queries = new Map<
      string,
      { queryKey: QueryKey; interval: number }
    >();

    for (const subscription of this.subscriptions.values()) {
      if (!subscription.active) continue;
      const current = queries.get(subscription.queryHash);
      if (!current || subscription.interval < current.interval) {
        queries.set(subscription.queryHash, {
          queryKey: subscription.queryKey,
          interval: subscription.interval,
        });
      }
    }

    return queries;
  }

  private rebuildTimers() {
    const intervals = new Set(
      [...this.activeQueriesByInterval().values()].map(({ interval }) => interval),
    );

    for (const [interval, timer] of this.timers) {
      if (!intervals.has(interval)) {
        this.environment.clearInterval(timer);
        this.timers.delete(interval);
      }
    }

    for (const interval of intervals) {
      if (this.timers.has(interval)) continue;
      this.timers.set(
        interval,
        this.environment.setInterval(() => this.refetchInterval(interval), interval),
      );
    }
  }

  private refetchInterval(interval: number) {
    if (!this.environment.isDocumentVisible()) return;

    for (const { queryKey, interval: queryInterval } of this.activeQueriesByInterval().values()) {
      if (queryInterval !== interval) continue;
      void this.queryClient.refetchQueries({
        queryKey,
        exact: true,
        type: "active",
      });
    }
  }
}
