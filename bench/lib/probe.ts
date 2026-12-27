/** What the page did between `start` and `stop`. Every number is the same on a fast or a slow machine. */
export interface Work {
  /** Components that ran, by name. */
  renders: Record<string, number>;
  commits: number;
  domWrites: number;
}

export interface Hour {
  timers: number;
  wakeups: number;
  polls: number;
}

export interface Probe {
  start(): void;
  stop(): Work;
  /** Waits for the next frame to be drawn and gives the time then. */
  painted(): Promise<number>;
  /**
   * Waits until the page has done all that it asked the browser to do later: frames, idle moments, short timers of a
   * clock that runs, and fonts. A long table, for example, finishes its rows out of view when the browser is idle. How
   * soon that is depends on the machine, so whoever counts waits for it first.
   */
  quiet(): Promise<void>;
  /** Times from the next press or key to the frame that shows its result. */
  arm(name: string): void;
  result(): Promise<{ time: number; long: number }>;
  /** Moves the pretend clock and runs what falls due, one moment at a time. */
  advance(ms: number): Promise<Hour>;
  setHidden(hidden: boolean): void;
  now(): number;
}

declare global {
  interface Window {
    probe: Probe;
  }
}

export interface ProbeOptions {
  /** Counts renders and changes. Never on while something is timed. */
  count: boolean;
  /** "still": intervals never fire. "pretend": every timer and clock moves only with `advance`. */
  clock: "still" | "pretend";
  /** What the pretend clock starts at. */
  at: number;
}

/** Runs in the page, before anything else. It must not use anything from outside itself. */
export function installProbe({ count, clock, at }: ProbeOptions): void {
  const read = performance.now.bind(performance);
  const later = window.setTimeout.bind(window);
  const cancel = window.clearTimeout.bind(window);

  const turn = () =>
    new Promise<void>((resolve) => {
      const { port1, port2 } = new MessageChannel();
      port1.onmessage = () => {
        port1.close();
        resolve();
      };
      port2.postMessage(null);
    });
  const nextFrame = window.requestAnimationFrame.bind(window);
  const frame = () => new Promise<void>((resolve) => nextFrame(() => resolve()));
  const nextIdle = window.requestIdleCallback.bind(window);
  const cancelIdle = window.cancelIdleCallback.bind(window);

  /** What the page has asked for and the browser has not done yet. */
  const asked = new Set<string>();
  window.requestIdleCallback = (run, options) => {
    const id = nextIdle((deadline) => {
      asked.delete(`idle moment ${id}`);
      run(deadline);
    }, options);
    asked.add(`idle moment ${id}`);
    return id;
  };
  window.cancelIdleCallback = (id) => {
    asked.delete(`idle moment ${id}`);
    cancelIdle(id);
  };
  const painted = async () => {
    await frame();
    await turn();
    return read();
  };

  // --- Counting ---
  let renders = new Map<string, number>();
  let commits = 0;
  let domWrites = 0;
  let counting = false;

  interface Fiber {
    tag: number;
    flags: number;
    type: unknown;
    child: Fiber | null;
    sibling: Fiber | null;
    alternate: Fiber | null;
  }
  // Function, class, forwardRef and simple memo components. A memo with a comparison of its own (14)
  // only wraps the component that is counted.
  const COMPONENTS = new Set([0, 1, 11, 15]);
  const RAN = 1;
  const nameOf = (type: unknown): string => {
    const one = type as { displayName?: string; name?: string; type?: unknown; render?: unknown };
    return (
      one?.displayName ||
      one?.name ||
      (one?.type || one?.render ? nameOf(one.type ?? one.render) : "?")
    );
  };
  /** Follows only what this commit touched, as React's own developer tools do. */
  const visit = (first: Fiber | null) => {
    for (let fiber = first; fiber; fiber = fiber.sibling) {
      const before = fiber.alternate;
      if (COMPONENTS.has(fiber.tag) && (!before || fiber.flags & RAN)) {
        const name = nameOf(fiber.type);
        renders.set(name, (renders.get(name) ?? 0) + 1);
      }
      if (!before || fiber.child !== before.child) visit(fiber.child);
    }
  };
  if (count) {
    Object.assign(window, {
      __REACT_DEVTOOLS_GLOBAL_HOOK__: {
        supportsFiber: true,
        inject: () => 1,
        onCommitFiberRoot(_id: number, root: { current: Fiber }) {
          if (!counting) return;
          commits += 1;
          visit(root.current);
        },
        onCommitFiberUnmount() {},
        onPostCommitFiberRoot() {},
      },
    });
  }
  const observer = new MutationObserver((records) => {
    domWrites += records.length;
  });

  // --- Clocks ---
  interface Timer {
    due: number;
    every: number | null;
    run: () => void;
  }
  let moment = 0;
  let last = 0;
  const timers = new Map<number, Timer>();
  const short = new Set<number>();
  if (clock === "pretend") {
    const set =
      (every: boolean) =>
      (run: TimerHandler, ms = 0, ...rest: unknown[]) => {
        last += 1;
        const wait = Math.max(Number(ms) || 0, every ? 1 : 0);
        const act = () => (run as (...values: unknown[]) => void)(...rest);
        timers.set(last, { due: moment + wait, every: every ? wait : null, run: act });
        return last;
      };
    const clear = (id?: number) => {
      if (id !== undefined) timers.delete(id);
    };
    const RealDate = Date;
    Object.assign(window, {
      setTimeout: set(false),
      setInterval: set(true),
      clearTimeout: clear,
      clearInterval: clear,
    });
    const cancelFrame = window.cancelAnimationFrame.bind(window);
    window.requestAnimationFrame = (run) => {
      const id = nextFrame((time) => {
        asked.delete(`frame ${id}`);
        run(time);
      });
      asked.add(`frame ${id}`);
      return id;
    };
    window.cancelAnimationFrame = (id) => {
      asked.delete(`frame ${id}`);
      cancelFrame(id);
    };
    RealDate.now = () => at + moment;
    performance.now = () => moment;
  } else {
    window.setInterval = (() => 0) as unknown as typeof window.setInterval;
    if (count) {
      // Where a frame falls among other work depends on how busy the machine is. Each callback waits
      // until the page has had time to finish everything else, so the order is always the same.
      const HELD = 40;
      const frames = new Set<number>();
      window.requestAnimationFrame = (run) => {
        const id = later(() => {
          short.delete(id);
          nextFrame((time) => {
            if (frames.delete(id)) run(time);
          });
        }, HELD);
        frames.add(id);
        short.add(id);
        return id;
      };
      window.cancelAnimationFrame = (id) => {
        frames.delete(id);
        short.delete(id);
        cancel(id);
      };
      window.setTimeout = ((run: TimerHandler, ms = 0, ...rest: unknown[]) => {
        const id = later(
          () => {
            short.delete(id);
            (run as (...values: unknown[]) => void)(...rest);
          },
          Math.max(ms, HELD / 2),
        );
        if (ms < 3000) short.add(id);
        return id;
      }) as typeof window.setTimeout;
      window.clearTimeout = (id) => {
        short.delete(Number(id));
        cancel(Number(id));
      };
    }
  }

  // --- Presses ---
  const opened = (popup: string) =>
    document.querySelector(popup) !== null &&
    document.querySelector("#root main [aria-expanded=true]") !== null;
  const DONE: Record<string, () => boolean> = {
    menu: () => opened("[role=menu]"),
    dialog: () => document.querySelector("[role=dialog], dialog[open]") !== null,
    select: () => opened("[role=listbox]"),
    switch: () => document.querySelector("[role=switch][aria-checked=true]") !== null,
    theme: () => document.documentElement.dataset.pgMode === "light",
    fold: () => document.querySelector(".pg-sidebar [aria-expanded=false]") !== null,
    search: () => document.querySelectorAll("tbody tr").length < 400,
    sort: () => document.querySelector("[aria-sort]") !== null,
  };
  let long: { start: number; time: number }[] = [];
  new PerformanceObserver((list) => {
    for (const { startTime, duration } of list.getEntries()) {
      long.push({ start: startTime, time: duration });
    }
  }).observe({ type: "longtask" });
  let outcome: Promise<{ time: number; long: number }> | null = null;

  window.probe = {
    painted,
    now: read,
    start() {
      renders = new Map();
      commits = 0;
      observer.observe(document, {
        subtree: true,
        childList: true,
        attributes: true,
        characterData: true,
      });
      observer.takeRecords();
      domWrites = 0;
      counting = true;
    },
    stop() {
      counting = false;
      domWrites += observer.takeRecords().length;
      observer.disconnect();
      return { renders: Object.fromEntries(renders), commits, domWrites };
    },
    async quiet() {
      const LONGEST = 30_000;
      const begun = read();
      for (let calm = 0; calm < 3; ) {
        await new Promise((resolve) => later(resolve, 20));
        await painted();
        // The browser calls it idle only when no message waits either, such as the next piece of React's work.
        await new Promise((resolve) => nextIdle(resolve, { timeout: LONGEST }));
        const left = [...asked, ...[...short].map((id) => `timer ${id}`)];
        if (document.fonts.status === "loading") left.push("fonts");
        calm = left.length > 0 ? 0 : calm + 1;
        if (read() - begun > LONGEST) throw new Error(`The page never rests: ${left.join(", ")}`);
      }
    },
    arm(name) {
      const done = DONE[name];
      if (!done) throw new Error(`No press named ${name}`);
      if (done()) throw new Error(`${name} was done before it was asked for`);
      long = [];
      outcome = new Promise((resolve, reject) => {
        const measure = async (event: Event) => {
          removeEventListener("pointerdown", begin, true);
          removeEventListener("keydown", begin, true);
          const from = event.timeStamp;
          for (;;) {
            await frame();
            const shown = done();
            await turn();
            if (shown) break;
            if (read() - from > 6000) throw new Error(`${name} never showed its result`);
          }
          const to = read();
          // The browser reports a long task only after it, in a turn of its own.
          await new Promise((next) => later(next, 60));
          const over = long.filter(({ start }) => start >= from - 1 && start <= to);
          resolve({ time: to - from, long: over.reduce((sum, { time }) => sum + time, 0) });
        };
        const begin = (event: Event) => void measure(event).catch(reject);
        addEventListener("pointerdown", begin, true);
        addEventListener("keydown", begin, true);
        later(() => reject(new Error(`${name}: the press never came`)), 10_000);
      });
      outcome.catch(() => {});
    },
    async result() {
      if (!outcome) throw new Error("Nothing was armed");
      return outcome;
    },
    async advance(ms) {
      const until = moment + ms;
      const before = (window as unknown as { live?: { polls: number } }).live?.polls ?? 0;
      let fired = 0;
      let wakeups = 0;
      for (;;) {
        const next = Math.min(...[...timers.values()].map(({ due }) => due));
        if (next > until) break;
        moment = Math.max(moment, next);
        wakeups += 1;
        for (const [id, timer] of [...timers]) {
          if (timer.due > moment || !timers.has(id)) continue;
          if (timer.every === null) timers.delete(id);
          else timer.due += timer.every;
          fired += 1;
          timer.run();
        }
        // Two turns: one for answers and one for what React does with them.
        await turn();
        await turn();
      }
      moment = until;
      const polls = (window as unknown as { live?: { polls: number } }).live?.polls ?? 0;
      return { timers: fired, wakeups, polls: polls - before };
    },
    setHidden(hidden) {
      Object.defineProperty(document, "hidden", { configurable: true, value: hidden });
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        value: hidden ? "hidden" : "visible",
      });
      document.dispatchEvent(new Event("visibilitychange"));
    },
  };
}
