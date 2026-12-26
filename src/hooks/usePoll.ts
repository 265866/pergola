import { notBuilt } from "../lib/stub";

/** What a read gets to work with. */
export interface PollContext {
  /** Aborted when the read is replaced, times out, or the part unmounts. */
  signal: AbortSignal;
}

/** Holds results by key, so two parts share one read and Back shows the last data at once. */
export interface PollCache {
  /** Marks results that started before now as out of date, after a write. Null means every key. */
  invalidate(key: string | null): void;
  /** Reads ahead, such as when the pointer is over a link. */
  prefetch<T>(key: string, read: (context: PollContext) => Promise<T>): void;
  clear(): void;
}

export interface PollOptions<T> {
  /** Names the data. Changing it reads again and keeps showing the old data until then. */
  key: string;
  /** The app's own request. Throw to report a failure. Null pauses, and keeps what is on screen. */
  read: ((context: PollContext) => Promise<T>) | null;
  /**
   * Milliseconds from the end of one read to the start of the next. Null reads once. A function
   * decides from the last data, such as faster while a job runs.
   */
  every: number | null | ((data: T | undefined) => number | null);
  /** Data that is already here, such as from the server's HTML. */
  initial?: { data: T; at: number } | undefined;
  /** Gives up on a read after this long, in milliseconds. Defaults to 20000. */
  timeout?: number | undefined;
  /** Stops while the tab is hidden, and reads at once when it returns. Defaults to true. */
  pauseWhenHidden?: boolean | undefined;
  /** Stops while a dialog or menu is open. Defaults to false. */
  pauseWhenLayerOpen?: boolean | undefined;
  /** Reads again when the window gains focus. Defaults to false. */
  onFocus?: boolean | undefined;
  /** Shares reads with other parts that use the same key. */
  cache?: PollCache | undefined;
}

export interface Poll<T> {
  /** The last good data. A failure never clears it. */
  data: T | undefined;
  /** Why the last read failed, or null once one works. */
  error: Error | null;
  /** The first read is running and there is nothing to show. */
  loading: boolean;
  /** A read is running over data that is already here. */
  refreshing: boolean;
  /** When the data was read. */
  updatedAt: number | null;
  /** When the last try ended, whether it worked or not. */
  checkedAt: number | null;
  /** Reads now. Resolves once that read ends, and rejects if it failed. */
  reload: () => Promise<void>;
  /** Drops any read that started before now, because a write has changed the data, then reads. */
  invalidate: () => void;
}

/**
 * Reads the app's data again and again. One read runs at a time, an older answer never replaces a
 * newer one, and the last good data stays through a failure. It never fetches by itself.
 */
export function usePoll<T>(options: PollOptions<T>): Poll<T> {
  return notBuilt("usePoll", options);
}

export function createPollCache(): PollCache {
  return notBuilt("createPollCache");
}
