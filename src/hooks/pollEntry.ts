import { keep } from "../lib/keep";
import type { PollCache, PollContext } from "./usePoll";

type Read = (context: PollContext) => Promise<unknown>;

/** The cache holds data of many types. Reads that share a key have to agree on its own. */
export const readForKey = <T>(read: (context: PollContext<T>) => Promise<T>): Read => read as Read;

export interface PollState {
  /** Whether anything was ever read. The data itself may be undefined. */
  has: boolean;
  data: unknown;
  error: Error | null;
  /** Null with data only for a read ahead that no part has shown yet. */
  updatedAt: number | null;
  checkedAt: number | null;
  running: boolean;
}

/** One mounted `usePoll`, with what it asked for last. */
export interface Reader {
  read: Read | null;
  every: number | null | ((data: unknown) => number | null);
  timeout: number;
  pauseWhenHidden: boolean;
  onFocus: boolean;
  /** Waiting for a dialog or menu to close. */
  paused: boolean;
  now: () => number;
  /** Words for a read that took too long. */
  noAnswer: (seconds: number) => string;
}

interface Waiter {
  resolve: () => void;
  reject: (error: Error) => void;
}

interface Run {
  controller: AbortController;
  startedAt: number;
  waiters: Waiter[];
  timer: ReturnType<typeof setTimeout> | undefined;
}

export const DEFAULT_TIMEOUT = 20_000;
/** How long a result with no interval of its own is good enough for a part that appears. */
const FRESH = 10_000;
/** A failure that comes at once must not be tried again at once, whatever the interval. */
const AFTER_FAILURE = 1000;
/** `setTimeout` runs at once for anything longer. */
const LONGEST = 2 ** 31 - 1;
const KEPT = 100;
/** How much longer a tab waits after another one's read, so that the other one reads next time too. */
const BEHIND = 1.2;

const EMPTY: PollState = {
  has: false,
  data: undefined,
  error: null,
  updatedAt: null,
  checkedAt: null,
  running: false,
};

/** Runs on while the clock on the wall is set, so an interval keeps its length. */
const elapsed = () => performance.now();
/** The same moment in every tab of a browser. */
const shared = () => performance.timeOrigin + performance.now();

/** The data of one key, and the only place that reads it. */
export class PollEntry {
  private state = EMPTY;
  private readonly listeners = new Set<() => void>();
  private readonly readers = new Set<Reader>();
  private run: Run | null = null;
  /** Reloads asked for during a read. They share the next one. */
  private queued: Waiter[] | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private endedAt: number | null = null;
  private hiddenAt: number | null = null;
  /** The data is out of date, or a read that was wanted never ended. The next reader reads at once. */
  private stale = false;
  /** The data came from the app and not from a read. It is not read again without an interval. */
  private seeded = false;
  /** The data came from a read of another tab. */
  private followed = false;
  /** When the read of the data started, or the data was last called out of date. */
  private knownAt = 0;

  private readonly home: Cache | null;
  private readonly key: string;

  /** Without a `home`, the data is for one part only. */
  constructor(home: Cache | null = null, key = "") {
    this.home = home;
    this.key = key;
  }

  readonly get = (): PollState => this.state;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** Nobody uses it, so a cache may forget it. */
  get idle(): boolean {
    return this.readers.size === 0 && this.run === null;
  }

  join(reader: Reader): () => void {
    if (this.readers.size === 0) {
      document.addEventListener("visibilitychange", this.onVisibility);
      window.addEventListener("focus", this.onFocus);
      this.hiddenAt = null;
      // Coming back to a page: an old failure, or old data that nothing would refresh.
      const old = !this.seeded && this.endedAt !== null && elapsed() - this.endedAt >= FRESH;
      if (this.state.error || (old && this.wait(reader) === null)) this.stale = true;
    }
    this.readers.add(reader);
    this.schedule();
    return () => {
      this.readers.delete(reader);
      if (this.readers.size > 0) {
        this.changed();
        return;
      }
      clearTimeout(this.timer);
      document.removeEventListener("visibilitychange", this.onVisibility);
      window.removeEventListener("focus", this.onFocus);
      // Another part may take over in the same update, and then the read goes on.
      queueMicrotask(() => {
        if (this.readers.size > 0) return;
        this.seeded = false;
        this.stop();
        this.home?.trim();
      });
    };
  }

  /** Call it after a reader asked for something else. */
  changed(): void {
    if (this.readers.size === 0) return;
    if (this.run && !this.pick()) this.stop();
    this.schedule();
  }

  /** Takes data the app already has. */
  seed(data: unknown, at: number, now: number): void {
    if (this.state.has && this.state.updatedAt !== null && at <= this.state.updatedAt) return;
    this.endedAt = elapsed() - Math.max(0, now - at);
    this.stale = false;
    this.seeded = true;
    const kept = this.state.has ? keep(this.state.data, data) : data;
    this.set({ has: true, data: kept, error: null, updatedAt: at, checkedAt: at });
  }

  /** Dates a read ahead by the clock of the part that first shows it. */
  stamp(now: number): void {
    if (!this.state.has || this.state.updatedAt !== null || this.endedAt === null) return;
    const at = now - (elapsed() - this.endedAt);
    this.state = { ...this.state, updatedAt: at, checkedAt: at };
  }

  reload(): Promise<void> {
    if (!this.pick()) return Promise.resolve();
    const promise = new Promise<void>((resolve, reject) => {
      const waiter = { resolve, reject };
      if (this.run) this.queued = [...(this.queued ?? []), waiter];
      else this.start([waiter]);
    });
    // The state already holds the error, so a caller may ignore the promise.
    promise.catch(() => {});
    return promise;
  }

  /** Takes what another tab read, unless this one knows better. */
  receive(data: unknown, startedAt: number): void {
    if (startedAt <= this.knownAt || (this.idle && !this.state.has)) return;
    const reader = [...this.readers].pop();
    const now = reader ? reader.now() : null;
    this.knownAt = startedAt;
    this.endedAt = elapsed();
    this.followed = true;
    this.stale = false;
    const kept = this.state.has ? keep(this.state.data, data) : data;
    this.set({ has: true, data: kept, error: null, updatedAt: now, checkedAt: now });
    if (reader) this.schedule();
  }

  invalidate(): void {
    this.stale = true;
    this.knownAt = shared();
    const waiters = this.drop();
    if (this.pick()) this.start(waiters);
    else settle(waiters);
  }

  prefetch(read: Read): void {
    const fresh = this.endedAt !== null && elapsed() - this.endedAt < FRESH;
    if (!this.idle || (this.state.has && fresh && !this.stale)) return;
    this.begin(read, DEFAULT_TIMEOUT, []);
  }

  /** Forgets everything, and reads again for whoever is still here. */
  reset(): void {
    const waiters = this.drop();
    this.endedAt = null;
    this.stale = false;
    this.knownAt = shared();
    this.set(EMPTY);
    if (this.pick()) this.start(waiters);
    else settle(waiters);
  }

  /** Leaves nothing behind for a part that still holds it. */
  forget(): void {
    this.state = EMPTY;
    this.endedAt = null;
  }

  private set(change: Partial<PollState>): void {
    this.state = { ...this.state, ...change };
    for (const listener of [...this.listeners]) listener();
  }

  /** The reader whose function runs. All of them read the same thing, so the newest will do. */
  private pick(): (Reader & { read: Read }) | undefined {
    return [...this.readers]
      .reverse()
      .find((reader): reader is Reader & { read: Read } => reader.read !== null);
  }

  private wait({ every }: Reader): number | null {
    const wait = typeof every === "function" ? every(this.state.data) : every;
    return wait !== null && wait >= 0 ? wait : null;
  }

  private polls(reader: Reader): boolean {
    const hidden = reader.pauseWhenHidden && document.hidden;
    return reader.read !== null && !reader.paused && !hidden;
  }

  private due(reader: Reader): number {
    if (reader.read === null) return Number.POSITIVE_INFINITY;
    if (this.stale || this.endedAt === null) return Number.NEGATIVE_INFINITY;
    const wait = this.polls(reader) ? this.wait(reader) : null;
    if (wait === null) return Number.POSITIVE_INFINITY;
    if (this.state.error) return this.endedAt + Math.max(wait, AFTER_FAILURE);
    return this.endedAt + (this.followed ? wait * BEHIND : wait);
  }

  private readonly schedule = (): void => {
    clearTimeout(this.timer);
    if (this.run) return;
    const left = Math.min(...[...this.readers].map((reader) => this.due(reader))) - elapsed();
    if (left <= 0) this.start([]);
    else if (left < Number.POSITIVE_INFINITY) {
      this.timer = setTimeout(this.schedule, Math.min(Math.ceil(left), LONGEST));
    }
  };

  private start(waiters: Waiter[]): void {
    const reader = this.pick();
    if (reader) this.begin(reader.read, reader.timeout, waiters);
    else settle(waiters);
  }

  private begin(read: Read, timeout: number, waiters: Waiter[]): void {
    clearTimeout(this.timer);
    const run: Run = {
      controller: new AbortController(),
      startedAt: elapsed(),
      waiters,
      timer: undefined,
    };
    this.run = run;
    this.stale = false;
    if (timeout <= LONGEST) {
      run.timer = setTimeout(() => {
        const words = [...this.readers].pop()?.noAnswer(timeout / 1000);
        const error = new Error(words);
        error.name = "TimeoutError";
        this.end(run, { error });
        run.controller.abort(error);
      }, timeout);
    }
    this.set({ running: true });
    // Async, so a function that throws before its first await is a failed read too.
    const answer = (async () =>
      read({ signal: run.controller.signal, previous: this.state.data }))();
    answer.then(
      (data) => this.end(run, { data }),
      (error: unknown) =>
        this.end(run, { error: error instanceof Error ? error : new Error(String(error)) }),
    );
  }

  private end(run: Run, result: { data: unknown } | { error: Error }): void {
    // Timed out, or replaced by a newer read.
    if (this.run !== run) return;
    clearTimeout(run.timer);
    this.run = null;
    const reader = [...this.readers].pop();
    const now = reader ? reader.now() : null;
    if ("data" in result) {
      this.endedAt = elapsed();
      this.followed = false;
      const startedAt = performance.timeOrigin + run.startedAt;
      // Another tab may have read later than this one, and have been faster.
      const isOlder = this.state.has && startedAt < this.knownAt;
      const answer = isOlder ? this.state.data : result.data;
      this.knownAt = Math.max(startedAt, this.knownAt);
      const data = this.state.has ? keep(this.state.data, answer) : answer;
      this.set({ has: true, data, error: null, updatedAt: now, checkedAt: now, running: false });
      if (!isOlder) this.home?.onRead?.(this.key, data, startedAt);
      settle(run.waiters);
    } else if (reader) {
      this.endedAt = elapsed();
      this.set({ error: result.error, checkedAt: now, running: false });
      for (const waiter of run.waiters) waiter.reject(result.error);
    } else {
      // A read ahead that failed is forgotten. The part that needs it will ask itself.
      this.stale = true;
      this.set({ running: false });
    }
    const next = this.queued;
    this.queued = null;
    if (next) this.start(next);
    else this.schedule();
  }

  /** Aborts the read, whose answer no longer counts, and hands over who was waiting. */
  private drop(): Waiter[] {
    const { run } = this;
    const waiters = [...(run?.waiters ?? []), ...(this.queued ?? [])];
    this.run = null;
    this.queued = null;
    if (run) {
      clearTimeout(run.timer);
      run.controller.abort();
    }
    return waiters;
  }

  private stop(): void {
    if (this.run) {
      const waiters = this.drop();
      this.stale = true;
      this.set({ running: false });
      settle(waiters);
    }
  }

  private readonly onVisibility = (): void => {
    if (document.hidden) {
      this.hiddenAt = elapsed();
      this.schedule();
      return;
    }
    const { hiddenAt, run } = this;
    this.hiddenAt = null;
    const returns = [...this.readers].some(
      (reader) => reader.pauseWhenHidden && this.polls(reader) && this.wait(reader) !== null,
    );
    // While it was hidden, another tab may have read for this one too.
    const isFresh = this.followed && [...this.readers].every((one) => this.due(one) > elapsed());
    if (!returns || (isFresh && !run)) this.schedule();
    else if (!run) this.start([]);
    // A read from before the tab was hidden may have been frozen half way.
    else if (hiddenAt !== null && run.startedAt <= hiddenAt) this.start(this.drop());
  };

  private readonly onFocus = (): void => {
    const wanted = [...this.readers].some((reader) => reader.onFocus && this.polls(reader));
    if (wanted && !this.run) this.start([]);
  };
}

function settle(waiters: readonly Waiter[]): void {
  for (const waiter of waiters) waiter.resolve();
}

export class Cache implements PollCache {
  /** Goes up when everything is cleared, so a part also lets go of data it kept from another key. */
  epoch = 0;
  /** Set to pass on what is read here. */
  onRead: ((key: string, data: unknown, startedAt: number) => void) | null = null;
  private readonly entries = new Map<string, PollEntry>();

  private trims = false;

  /** Oldest use first, so the ones to forget are at the front. */
  entry(key: string): PollEntry {
    const entry = this.entries.get(key) ?? new PollEntry(this, key);
    this.use(key, entry);
    return entry;
  }

  /**
   * Call it when a part begins to use an entry. It may have been forgotten since it was drawn, and is
   * then kept again, or it is no longer the one of its key, and the part has to take the other.
   */
  adopt(key: string, entry: PollEntry): boolean {
    const other = this.entries.get(key);
    if (other && other !== entry) return false;
    this.use(key, entry);
    return true;
  }

  /** Forgets what nobody uses. It waits a moment, because parts that were just drawn use theirs only then. */
  trim(): void {
    if (this.trims || this.entries.size <= KEPT) return;
    this.trims = true;
    void Promise.resolve().then(() => {
      this.trims = false;
      for (const [key, entry] of this.entries) {
        if (this.entries.size <= KEPT) break;
        if (!entry.idle) continue;
        entry.forget();
        this.entries.delete(key);
      }
    });
  }

  private use(key: string, entry: PollEntry): void {
    this.entries.delete(key);
    this.entries.set(key, entry);
    this.trim();
  }

  invalidate(key: string | null): void {
    const entries = key === null ? [...this.entries.values()] : [this.entries.get(key)];
    for (const entry of entries) entry?.invalidate();
  }

  /** What another tab read for this key, if it is in use here. */
  receive(key: string, data: unknown, startedAt: number): void {
    this.entries.get(key)?.receive(data, startedAt);
  }

  prefetch<T>(key: string, read: (context: PollContext<T>) => Promise<T>): void {
    this.entry(key).prefetch(readForKey(read));
  }

  clear(): void {
    this.epoch += 1;
    for (const [key, entry] of [...this.entries]) {
      entry.reset();
      if (entry.idle) this.entries.delete(key);
    }
  }
}
