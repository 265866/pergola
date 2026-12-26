import { Cache, elapsed } from "../hooks/pollEntry";
import type { PollCache } from "../hooks/usePoll";

interface Message {
  key: string;
  data: unknown;
  /** When its read started, on the clock that all tabs of a browser share. */
  startedAt: number;
}

const isMessage = (value: unknown): value is Message =>
  typeof value === "object" && value !== null && "key" in value && "startedAt" in value;

/**
 * Lets the open tabs of an app poll as one. A tab passes on what it read, and the others show it and
 * start their wait again, a little longer. So one tab reads and the rest follow, and when it closes
 * or is hidden, the next one takes over by itself. Returns a function that ends it.
 *
 * `name` has to be the same in all tabs, and another one for each person who may sign in.
 */
export function shareTabs(cache: PollCache, name: string): () => void {
  if (!(cache instanceof Cache) || typeof BroadcastChannel !== "function") return () => {};
  const channel = new BroadcastChannel(`pergola.poll.${name}`);
  cache.onRead = (key, data, startedAt) => {
    try {
      const at = performance.timeOrigin + startedAt;
      channel.postMessage({ key, data, startedAt: at } satisfies Message);
    } catch {
      // Data that cannot be copied, such as a function. The other tabs read for themselves.
    }
  };
  channel.onmessage = ({ data: message }: MessageEvent<unknown>) => {
    if (!isMessage(message)) return;
    // The clock of a tab stands still while the computer sleeps, so another tab's may be ahead.
    const startedAt = Math.min(message.startedAt - performance.timeOrigin, elapsed());
    cache.receive(message.key, message.data, startedAt);
  };
  return () => {
    cache.onRead = null;
    channel.close();
  };
}
