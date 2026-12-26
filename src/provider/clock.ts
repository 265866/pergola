import { useContext, useSyncExternalStore } from "react";
import { PergolaContext } from "./context";

/** One clock for the page, so every relative time changes together. */
export interface Clock {
  /** The time at the last tick. */
  get(): number;
  getServer(): number;
  subscribe(listener: () => void): () => void;
  /** Replaces where the time comes from, for a server's clock. */
  setSource(read: () => number): void;
}

const TICK = 1000;

/** It runs a timer only while something is listening, and reads nothing when created. */
export function createClock(read: () => number, serverNow?: number): Clock {
  let source = read;
  let current: number | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;
  const listeners = new Set<() => void>();

  const tick = () => {
    current = source();
    for (const listener of [...listeners]) listener();
  };
  const get = () => {
    // With no timer running, the last tick may be long ago.
    if (current === null || (timer === null && Math.abs(source() - current) >= TICK)) {
      current = source();
    }
    return current;
  };

  return {
    get,
    getServer: () => serverNow ?? get(),
    subscribe(listener) {
      listeners.add(listener);
      timer ??= setInterval(tick, TICK);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0 && timer !== null) {
          clearInterval(timer);
          timer = null;
        }
      };
    },
    setSource(next) {
      if (next === source) return;
      source = next;
      if (current !== null) tick();
    },
  };
}

const never = () => () => {};

/**
 * The provider's time, updated together everywhere. `every` is how often the caller needs a new
 * value: with 30000, it renders again only every 30 seconds. The value itself is never rounded.
 */
export function useNow(every = TICK): number {
  const { clock } = useContext(PergolaContext);
  const hydrating = useSyncExternalStore(
    never,
    () => false,
    () => true,
  );
  const step = (now: number) => (every <= TICK ? now : Math.floor(now / every));
  useSyncExternalStore(
    clock.subscribe,
    () => step(clock.get()),
    () => step(clock.getServer()),
  );
  return hydrating ? clock.getServer() : clock.get();
}
