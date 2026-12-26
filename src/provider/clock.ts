import { useCallback, useContext, useSyncExternalStore } from "react";
import { PergolaContext } from "./context";

/** One clock for the page, so every relative time changes together. */
export interface Clock {
  /** The time at the last tick, never more than a second ago. */
  get(): number;
  getServer(): number;
  /** Calls back at the first whole second after the moment `next` gives, and asks it again then. */
  subscribe(listener: () => void, next: (now: number) => number): () => void;
  /** Replaces where the time comes from, for a server's clock. */
  setSource(read: () => number): void;
}

const TICK = 1000;
/** The longest sleep. The clock on the wall may be set meanwhile, or the laptop may be shut. */
const LONGEST = 60_000;

interface Listener {
  call: () => void;
  next: (now: number) => number;
  due: number;
}

/**
 * It has one timer, for the next moment at which something on the page changes, and none while the
 * tab is hidden or nothing is listening. It reads nothing when created.
 */
export function createClock(read: () => number, serverNow?: number): Clock {
  let source = read;
  let current: number | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;
  /** The whole second the timer is set for. */
  let wakes = Number.POSITIVE_INFINITY;
  const listeners = new Set<Listener>();

  const get = () => {
    if (current === null || Math.abs(source() - current) >= TICK) current = source();
    return current;
  };
  const plan = (listener: Listener, now: number) => {
    listener.due = Math.max(listener.next(now), now + 1);
  };
  const sleep = () => {
    if (timer !== null) clearInterval(timer);
    timer = null;
    wakes = Number.POSITIVE_INFINITY;
    if (listeners.size === 0 || document.hidden) return;
    for (const { due } of listeners) wakes = Math.min(wakes, due);
    if (wakes === Number.POSITIVE_INFINITY) return;
    wakes = Math.ceil(wakes / TICK) * TICK;
    // Set anew after each tick, so it never drifts away from the whole second.
    timer = setInterval(() => tick(), Math.min(Math.max(0, wakes - source()), LONGEST));
  };
  const tick = (all = false) => {
    const before = current ?? 0;
    const now = source();
    // A timer is a little late, by another amount each time. Counting from the whole second it was
    // set for keeps "8 s ago" from skipping to "10 s ago".
    current = now >= wakes && now - wakes < TICK ? wakes : now;
    for (const listener of [...listeners]) {
      // A clock that was set back has moments ahead that were behind.
      if (!all && current >= before && listener.due > current) continue;
      plan(listener, current);
      listener.call();
    }
    sleep();
  };
  const wake = () => (document.hidden ? sleep() : tick());

  return {
    get,
    getServer: () => serverNow ?? get(),
    subscribe(call, next) {
      const listener = { call, next, due: 0 };
      if (listeners.size === 0) document.addEventListener("visibilitychange", wake);
      listeners.add(listener);
      plan(listener, get());
      if (Math.ceil(listener.due / TICK) * TICK < wakes) sleep();
      return () => {
        listeners.delete(listener);
        if (listeners.size > 0) return;
        document.removeEventListener("visibilitychange", wake);
        sleep();
      };
    },
    setSource(next) {
      if (next === source) return;
      source = next;
      if (current !== null) tick(true);
    },
  };
}

const never = () => () => {};

/**
 * What `read` makes of the provider's time. The part draws again only when that is something else,
 * and is asked only at the moments `next` gives. Both may use nothing that is not in `id`.
 * With `fixed`, that is the time and nothing listens.
 */
export function useClock<Value extends string | number>(
  read: (now: number) => Value,
  next: (now: number) => number,
  id: string | number,
  fixed?: number | undefined,
): Value {
  const { clock } = useContext(PergolaContext);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `id` stands for all that `next` uses.
  const subscribe = useCallback(
    (listener: () => void) => clock.subscribe(listener, next),
    [clock, id],
  );
  return useSyncExternalStore(
    fixed === undefined ? subscribe : never,
    () => read(fixed ?? clock.get()),
    () => read(fixed ?? clock.getServer()),
  );
}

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
  const pace = Math.max(every, TICK);
  const step = (now: number) => Math.floor(now / pace);
  useClock(step, (now) => (step(now) + 1) * pace, pace);
  return hydrating ? clock.getServer() : clock.get();
}
