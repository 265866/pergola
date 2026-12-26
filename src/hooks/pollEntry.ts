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
  /** Asked for ahead, and no part has taken it over yet. */
  ahead: boolean;
  startedAt: number;
  waiters: Waiter[];
  timer: ReturnType<typeof setTimeout> | undefined;
}

/** What a cache tells the other tabs about its reads, and asks about theirs. Moments are of `elapsed()`. */
export interface Peers {
  began(key: string, startedAt: number, timeout: number): void;
  /** Without an answer it failed or was given up. */
  ended(key: string, startedAt: number, answer?: { data: unknown } | undefined): void;
  /** When to read what is due then: later if another tab is just reading it. */
  hold(key: string, due: number): number;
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
/** The least of that, in milliseconds, for the other one to say that it began. */
const LEAD = 50;

export const EMPTY: PollState = {
  has: false,
  data: undefined,
  error: null,
  updatedAt: null,
  checkedAt: null,
  running: false,
};

/** Runs on while the clock on the wall is set, so an interval keeps its length. */
export const elapsed = () => performance.now();

/**
 * The data of one key, and the only place that reads it.
 *
 * Which answer wins: each has the moment its read began, on this tab's own clock, and `knownAt` is the
 * moment up to which all is known here. An answer that began no later is refused, wherever it comes from.
 * What moves `knownAt` on is an answer that is taken (`take`), here or in another tab, data from the app,
 * and a write or a sign-out (`outdate`). A read here that began before that is given up at once, so one
 * that ends always counts, whether it worked or failed.
 *
 * Who wants a read: a part that is not paused, or who asked for it ahead. Without either it is given up
 * (`review`). Whoever waits for a read that is given up is let go, or waits for the one in its place.
 */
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
  private knownAt: number;

  private readonly home: Cache | null;
  private readonly key: string;

  /** Without a `home`, the data is for one part only. */
  constructor(home: Cache | null = null, key = "", knownAt = Number.NEGATIVE_INFINITY) {
    this.home = home;
    this.key = key;
    this.knownAt = knownAt;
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
    this.review();
    return () => {
      this.readers.delete(reader);
      if (this.readers.size === 0) {
        clearTimeout(this.timer);
        document.removeEventListener("visibilitychange", this.onVisibility);
        window.removeEventListener("focus", this.onFocus);
      }
      // Another part may take over in the same update, and then the read goes on.
      queueMicrotask(() => {
        this.review();
        if (this.readers.size > 0) return;
        this.seeded = false;
        this.home?.trim();
      });
    };
  }

  /** Call it after a reader asked for something else. */
  changed(): void {
    if (this.readers.size > 0) this.review();
  }

  /** Takes data the app already has, unless what is here is newer. */
  seed(data: unknown, at: number, now: number): boolean {
    const { has, updatedAt } = this.state;
    const readAt = elapsed() - Math.max(0, now - at);
    if (readAt <= this.knownAt || (has && updatedAt !== null && at <= updatedAt)) return false;
    this.seeded = true;
    this.followed = false;
    this.take(data, readAt, readAt, at);
    return true;
  }

  /** Dates a read ahead by the clock of the part that first shows it. */
  stamp(now: number): void {
    if (!this.state.has || this.state.updatedAt !== null || this.endedAt === null) return;
    const at = now - (elapsed() - this.endedAt);
    this.state = { ...this.state, updatedAt: at, checkedAt: at };
  }

  reload(reader: Reader): Promise<void> {
    // Paused, or gone.
    if (reader.read === null || !this.readers.has(reader)) return Promise.resolve();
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
    this.followed = true;
    this.take(data, startedAt, elapsed(), this.now());
  }

  invalidate(): void {
    this.stale = true;
    this.outdate();
  }

  prefetch(read: Read): void {
    const fresh = this.endedAt !== null && elapsed() - this.endedAt < FRESH;
    if (!this.idle || (this.state.has && fresh && !this.stale)) return;
    this.begin(read, DEFAULT_TIMEOUT, [], true);
  }

  /** Forgets everything, and reads again for whoever is still here. */
  reset(): void {
    this.stale = false;
    this.outdate(true);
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

  /** The time on the page of the newest part, or null when none is there. */
  private now(): number | null {
    return [...this.readers].pop()?.now() ?? null;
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
    return this.endedAt + (this.followed ? wait * BEHIND + LEAD : wait);
  }

  readonly schedule = (): void => {
    clearTimeout(this.timer);
    if (this.run) return;
    const due = Math.min(...[...this.readers].map((reader) => this.due(reader)));
    const left = (this.home?.peers?.hold(this.key, due) ?? due) - elapsed();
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

  private begin(read: Read, timeout: number, waiters: Waiter[], ahead = false): void {
    clearTimeout(this.timer);
    const run: Run = {
      controller: new AbortController(),
      ahead,
      startedAt: elapsed(),
      waiters,
      timer: undefined,
    };
    this.run = run;
    this.home?.peers?.began(this.key, run.startedAt, timeout);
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
    // Given up, or timed out.
    if (this.run !== run) return;
    // Its part left just now, and nobody took over.
    if (!run.ahead && !this.pick()) {
      this.review();
      return;
    }
    this.close(run, "data" in result ? result : undefined);
    if ("data" in result) {
      settle(run.waiters);
      this.followed = false;
      this.take(result.data, run.startedAt, elapsed(), this.now());
    } else {
      for (const waiter of run.waiters) waiter.reject(result.error);
      if (run.ahead) {
        // It is forgotten. The part that needs it will ask itself.
        this.stale = true;
        this.set({ running: false });
      } else {
        this.endedAt = elapsed();
        this.set({ error: result.error, checkedAt: this.now(), running: false });
      }
      this.next();
    }
    if (this.idle) this.home?.trim();
  }

  /** Shows an answer that counts. A read here that began before it does not count any more. */
  private take(data: unknown, startedAt: number, endedAt: number, now: number | null): void {
    this.knownAt = startedAt;
    this.endedAt = endedAt;
    this.stale = false;
    if (this.run && this.run.startedAt < startedAt) settle(this.drop());
    this.set({
      has: true,
      data: this.state.has ? keep(this.state.data, data) : data,
      error: null,
      updatedAt: now,
      checkedAt: now,
      running: this.run !== null,
    });
    this.next();
  }

  /** What began before now does not count any more. Who waits for it gets what is read after. */
  private outdate(all = false): void {
    this.knownAt = elapsed();
    const waiters = [...this.drop(), ...(this.queued ?? [])];
    this.queued = null;
    if (all) {
      this.endedAt = null;
      this.followed = false;
      this.set(EMPTY);
    }
    if (this.pick()) this.start(waiters);
    else {
      settle(waiters);
      if (this.state.running) this.set({ running: false });
    }
  }

  /** Gives up the read if nobody wants it. */
  private review(): void {
    if (this.run) {
      if (this.pick()) this.run.ahead = false;
      else if (!this.run.ahead) {
        settle([...this.drop(), ...(this.queued ?? [])]);
        this.queued = null;
        this.stale = true;
        this.set({ running: false });
      }
    }
    this.schedule();
  }

  /** The reloads asked for during a read, or else the wait for the next one. */
  private next(): void {
    const { queued } = this;
    if (queued && !this.run) {
      this.queued = null;
      this.start(queued);
    } else this.schedule();
  }

  /** Aborts the read, and hands over who was waiting for it. */
  private drop(): Waiter[] {
    const { run } = this;
    if (!run) return [];
    this.close(run);
    run.controller.abort();
    return run.waiters;
  }

  private close(run: Run, answer?: { data: unknown }): void {
    clearTimeout(run.timer);
    this.run = null;
    this.home?.peers?.ended(this.key, run.startedAt, answer);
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
  /** Set to share the reads with other tabs. */
  peers: Peers | null = null;
  private readonly entries = new Map<string, PollEntry>();

  private trims = false;
  /** When everything was last called out of date, for entries that come later. */
  private wroteAt = Number.NEGATIVE_INFINITY;
  /** The same for single keys, the hundred last. */
  private readonly writes = new Map<string, number>();

  /** Oldest use first, so the ones to forget are at the front. */
  entry(key: string): PollEntry {
    const entry =
      this.entries.get(key) ?? new PollEntry(this, key, this.writes.get(key) ?? this.wroteAt);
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
    if (key === null) {
      this.writeAll();
      for (const entry of [...this.entries.values()]) entry.invalidate();
      return;
    }
    this.writes.delete(key);
    this.writes.set(key, elapsed());
    for (const [oldest, at] of this.writes) {
      if (this.writes.size <= KEPT) break;
      // What is not remembered by name counts for all, which costs at most a read too many.
      this.writes.delete(oldest);
      this.wroteAt = at;
    }
    this.entries.get(key)?.invalidate();
  }

  private writeAll(): void {
    this.wroteAt = elapsed();
    this.writes.clear();
  }

  /** What another tab read for this key, if it is in use here. */
  receive(key: string, data: unknown, startedAt: number): void {
    this.entries.get(key)?.receive(data, startedAt);
  }

  /** Another tab ended its read of this key. */
  released(key: string): void {
    this.entries.get(key)?.schedule();
  }

  prefetch<T>(key: string, read: (context: PollContext<T>) => Promise<T>): void {
    this.entry(key).prefetch(readForKey(read));
  }

  clear(): void {
    this.epoch += 1;
    this.writeAll();
    for (const [key, entry] of [...this.entries]) {
      entry.reset();
      if (entry.idle) this.entries.delete(key);
    }
  }
}
