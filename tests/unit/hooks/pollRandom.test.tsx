import { expect, spyOn, test } from "bun:test";
import { act, render } from "@testing-library/react";
import { Activity, useLayoutEffect } from "react";
import {
  createPollCache,
  type Poll,
  type PollCache,
  type PollContext,
  usePoll,
} from "../../../index";
import { shareTabs } from "../../../poll";
import { Channel, deliver, pretendChannel } from "./channel";
import { appNow, pass, pretend, setHidden, stepClock, wrapper } from "./pollKit";

pretend();
pretendChannel();

/**
 * What a read or the app brings: for which key, and its place in the order of all that happened. The clock
 * may read the same for many events in a row, so it cannot tell them apart.
 */
interface Data {
  key: string;
  turn: number;
  /** The browser's time, and that of the app, whose clock may be set. */
  at: number;
  appAt: number;
  /** How often the app's clock had been set by then. */
  steps: number;
  isFromApp: boolean;
  /** Whose tab it is from, and after how many sign-outs there. */
  tab: number;
  person: number;
}
interface Request {
  data: Data;
  tab: Tab;
  key: string;
  signal: AbortSignal;
  isOpen: boolean;
  resolve: (data: Data) => void;
  reject: (error: Error) => void;
}
interface Tab {
  cache: PollCache;
  /** The turns of the last sign-out, the last write to all, and the last one to each key. */
  cleared: number;
  written: number;
  writes: Record<string, number>;
  ahead: Set<string>;
  index: number;
  person: number;
  /** When the app first gave this tab the data of each key and time. */
  given: Map<string, number>;
}
/** What a part got from the hook at some time, and may still call much later. */
interface Handle {
  poll: Poll<Data>;
  key: string;
  tab: Tab;
  person: number;
}
interface Props {
  key: string;
  isPaused: boolean;
  every: number | null;
  initial: { data: Data; at: number } | undefined;
}
type Screen = Pick<Poll<Data>, "data" | "error" | "updatedAt" | "checkedAt">;
interface Part {
  tab: Tab;
  props: Props;
  /** React keeps it but shows nothing of it. */
  isAway: boolean;
  /** Of the last time it was on the screen. */
  handle: Handle | null;
  /** What it showed after the last step. */
  last: Screen | null;
  draw: () => void;
  leave: () => void;
}
class Failure extends Error {
  turn = 0;
}

const KEYS = ["a", "b"];
const TIMEOUT = 40_000;

/**
 * Three tabs, with parts that come, go, pause, change their key and are hidden by React, and writes,
 * sign-outs, reloads, data from the app, hidden tabs, more keys than a cache keeps, and answers and messages
 * that arrive in any order or never. The app's clock is set back and forward, servers refuse everything for a
 * while, and what a part got from the hook is called long after. Many steps take no time at all.
 *
 * What is checked after each: nothing from before a sign-out is on any screen, and nothing from before a
 * write unless it was on that screen already. No step makes more than a few reads.
 */
async function world(seed: number, steps: number): Promise<void> {
  let state = seed * 7919 + 1;
  const random = (below: number) => {
    state = (state * 48271) % 2147483647;
    return state % below;
  };
  const one = <T,>(list: readonly T[]) => list[random(list.length)] as T;
  Channel.waiting = [];
  let turn = 0;
  const next = () => {
    turn += 1;
    return turn;
  };
  /** Earlier moments, for data that the app has had for a while. */
  const moments = [{ turn: 0, at: Date.now() - 60_000, appAt: appNow() - 60_000, steps: 0 }];
  let clockSteps = 0;
  let isOffline = false;

  const requests: Request[] = [];
  const parts: Part[] = [];
  const reloads: { is: string }[] = [];
  const ends: (() => void)[] = [];
  const tabs = Array.from({ length: 3 }, (_, index): Tab => {
    const cache = createPollCache();
    ends.push(shareTabs(cache, "robin"));
    return {
      ...{ cache, index, cleared: -1, written: -1, writes: {} },
      ...{ ahead: new Set(), person: 0, given: new Map() },
    };
  });
  const cutOf = (tab: Tab, key: string) => Math.max(tab.written, tab.writes[key] ?? -1);
  const made = (tab: Tab, key: string): Data => ({
    ...{ key, turn: next(), at: Date.now(), appAt: appNow(), steps: clockSteps },
    ...{ isFromApp: false, tab: tab.index, person: tab.person },
  });
  /**
   * When data is from. After the app's clock was set, its time says nothing, and then what counts is when the
   * app first gave it to the tab.
   */
  const turnOf = (tab: Tab, data: Data) =>
    data.isFromApp && data.steps !== clockSteps
      ? (tab.given.get(`${data.key} ${data.appAt}`) ?? data.turn)
      : data.turn;
  const live = () => requests.filter(({ isOpen, signal }) => isOpen && !signal.aborted);
  let reads = new Map<string, number>();
  const readFor =
    (tab: Tab, key: string) =>
    ({ signal }: PollContext) => {
      const data = made(tab, key);
      const name = `${tab.index} ${key}`;
      const count = (reads.get(name) ?? 0) + 1;
      reads.set(name, count);
      // One that is asked for again and again would never let the test go on.
      if (isOffline && count < 50) {
        return Promise.reject(Object.assign(new Failure("offline"), { turn: data.turn }));
      }
      return new Promise<Data>((resolve, reject) => {
        requests.push({ data, tab, key, signal, isOpen: true, resolve, reject });
      });
    };
  const settle = (request: Request, works: boolean) => {
    request.isOpen = false;
    const { data } = request;
    if (works) request.resolve(data);
    else request.reject(Object.assign(new Failure("offline"), { turn: data.turn }));
  };
  const settleOne = (works: boolean) => {
    if (live().length > 0) settle(one(live()), works);
  };
  const waitFor = (promise: Promise<void> | undefined) => {
    const entry = { is: promise ? "waiting" : "ended" };
    reloads.push(entry);
    const end = () => {
      entry.is = "ended";
    };
    promise?.then(end, end);
  };
  const reload = (part: Part) => waitFor(part.handle?.poll.reload());
  const fresh = (tab: Tab, key: string) => {
    const now = { turn: next(), at: Date.now(), appAt: appNow(), steps: clockSteps };
    moments.push(now);
    const from = random(2) === 0 ? now : one(moments);
    // The time is all that tells the app's data apart, so that of two keys never has the same.
    const appAt = key === "a" ? from.appAt : from.appAt - 0.5;
    const data = { ...made(tab, key), ...from, appAt, isFromApp: true };
    return { data, at: appAt };
  };
  const mount = (tab: Tab, props: Props) => {
    const part: Part = {
      ...{ tab, props, isAway: false, handle: null, last: null },
      draw: () => {},
      leave: () => view.unmount(),
    };
    const Reader = ({ key: name, isPaused, every, initial }: Props) => {
      const { key: of, appAt } = initial?.data ?? { key: "", appAt: 0 };
      if (!tab.given.has(`${of} ${appAt}`)) tab.given.set(`${of} ${appAt}`, turn);
      const { person } = tab;
      const poll = usePoll<Data>({
        key: name,
        read: isPaused ? null : readFor(tab, name),
        every,
        initial,
        cache: tab.cache,
        timeout: TIMEOUT,
      });
      // Only for a part that is shown, so it has what is on the screen.
      useLayoutEffect(() => {
        part.handle = { poll, key: name, tab, person };
      });
      return null;
    };
    const Page = () => (
      <Activity mode={part.isAway ? "hidden" : "visible"}>
        <Holder props={part.props} />
      </Activity>
    );
    const Holder = ({ props: given }: { props: Props }) => Reader(given);
    const view = render(<Page />, { wrapper, reactStrictMode: random(2) === 0 });
    part.draw = () => view.rerender(<Page />);
    parts.push(part);
    return part;
  };
  const change = (part: Part, props: Partial<Props>) => {
    part.props = { ...part.props, ...props };
    part.draw();
  };
  const leave = (part: Part) => {
    parts.splice(parts.indexOf(part), 1);
    part.leave();
  };

  let touched: Part | null = null;
  const withPart = (work: (part: Part) => void | Promise<void>) => async () => {
    if (parts.length === 0) return;
    touched = one(parts);
    await work(touched);
  };
  const isUsed = (tab: Tab, key: string) =>
    parts.some(
      (one) => one.tab === tab && one.props.key === key && !one.props.isPaused && !one.isAway,
    );
  let isHidden = false;
  const trail: string[] = [];
  const must = (holds: boolean, what: string) => {
    if (!holds) throw new Error(`seed ${seed}: ${what}\n${trail.join(" ")}`);
  };
  /** Prefetches so many other keys of a tab, with answers at once, and counts what was read. */
  const visit = async (tab: Tab, count: number) => {
    let reads = 0;
    await act(async () => {
      for (let index = 0; index < count; index += 1) {
        tab.cache.prefetch(`other ${index}`, async () => {
          reads += 1;
          return index;
        });
      }
    });
    return reads;
  };

  const handles: Handle[] = [];
  /** Marks what a call by a handle does, which is nothing after a sign-out. */
  const isOver = ({ tab, person }: Handle) => tab.person !== person;
  const invalidate = (handle: Handle) => {
    if (!isOver(handle)) handle.tab.writes[handle.key] = next();
    waitFor(handle.poll.invalidate());
  };
  const set = (handle: Handle) => {
    if (!isOver(handle)) handle.tab.writes[handle.key] = next();
    handle.poll.set({ ...made(handle.tab, handle.key), person: handle.person });
  };
  const call = (what: (handle: Handle) => void, handle: Handle | null) =>
    act(async () => {
      if (handle) what(handle);
    });

  const events: Record<string, () => void | Promise<void>> = {
    mount: () => {
      if (parts.length > 6) return;
      const [tab, key] = [one(tabs), one(KEYS)];
      touched = mount(tab, {
        key,
        isPaused: random(4) === 0,
        every: one([null, 5000, 30_000]),
        initial: random(3) === 0 ? fresh(tab, key) : undefined,
      });
    },
    leave: withPart(leave),
    pause: withPart((part) => change(part, { isPaused: !part.props.isPaused })),
    key: withPart((part) => change(part, { key: one(KEYS) })),
    pauseAtKey: withPart((part) => change(part, { key: one(KEYS), isPaused: true })),
    seed: withPart((part) => change(part, { initial: fresh(part.tab, part.props.key) })),
    seedAtKey: withPart((part) => {
      const key = one(KEYS);
      change(part, { key, initial: fresh(part.tab, key) });
    }),
    noSeed: withPart((part) => change(part, { initial: undefined })),
    away: withPart((part) => {
      part.isAway = !part.isAway;
      // It counts as a new part when it returns.
      if (part.isAway) part.last = null;
      part.draw();
    }),
    interval: withPart((part) => change(part, { every: one([null, 5000, 30_000]) })),
    reload: withPart((part) => act(async () => reload(part))),
    reloadTwice: withPart((part) =>
      act(async () => {
        reload(part);
        reload(part);
      }),
    ),
    write: () => {
      const [tab, key] = [one(tabs), one([...KEYS, null])];
      if (key === null) tab.written = next();
      else tab.writes[key] = next();
      return act(async () => waitFor(tab.cache.invalidate(key)));
    },
    writeOfPart: withPart(({ handle }) => call(invalidate, handle)),
    set: withPart(({ handle }) => call(set, handle)),
    // Long after, when the part may be gone and somebody else be signed in.
    lateCall: async () => {
      if (handles.length === 0) return;
      const handle = one(handles);
      const { size } = reads;
      await act(async () =>
        one([invalidate, set, set, () => waitFor(handle.poll.reload())])(handle),
      );
      if (isOver(handle)) must(reads.size === size, "a call from before the sign-out read");
    },
    clock: () => {
      clockSteps += 1;
      stepClock((random(2) === 0 ? 1 : -1) * (1 + random(20_000)));
    },
    offline: () => {
      isOffline = !isOffline;
    },
    clear: () => {
      const tab = one(tabs);
      tab.cleared = tab.written = next();
      tab.person += 1;
      return act(async () => tab.cache.clear());
    },
    prefetch: () => {
      const [tab, key] = [one(tabs), one(KEYS)];
      if (!isUsed(tab, key)) tab.ahead.add(key);
      tab.cache.prefetch(key, readFor(tab, key));
    },
    // More than the cache keeps, so what nobody uses is forgotten.
    crowd: () => visit(one(tabs), 130).then(() => {}),
    // One less than it keeps, whatever is on the screen besides.
    keeps: async () => {
      const tab = one(tabs);
      await visit(tab, 99);
      const again = await visit(tab, 99);
      must(again === 0, "a key was forgotten too early");
    },
    // A key that is new to all tabs. The second tab hears of the first one's read before it asks.
    share: async () => {
      if (isHidden || isOffline || parts.length > 6) return;
      const [first, second] = [one(tabs), one(tabs)];
      const key = `shared ${next()}`;
      // A write at almost the same moment would make the read count as older.
      await pass(3);
      const props = { key, isPaused: false, every: null, initial: undefined };
      mount(first, props);
      await deliver();
      if (random(2) === 0) await pass(random(5000));
      mount(second, { ...props });
      must(live().filter((request) => request.key === key).length === 1, "two tabs read the same");
    },
    hide: () => {
      isHidden = !isHidden;
      return setHidden(isHidden);
    },
    message: () => deliver(1),
    messages: () => deliver(),
    lost: () => void Channel.waiting.splice(random(3), 1),
    pass: () => pass(1 + random(8000)),
    passLittle: () => pass(1),
    passLong: () => pass(1 + random(50_000)),
    answer: () => act(async () => settleOne(true)),
    fail: () => act(async () => settleOne(false)),
    late: () =>
      act(async () => {
        const given = requests.filter(({ isOpen, signal }) => isOpen && signal.aborted);
        if (given.length > 0) settle(one(given), random(2) === 0);
      }),
    // The part leaves while the answer is on its way through the promises.
    answerAndLeave: withPart(async (part) => {
      const mine = live().find(({ tab, key }) => tab === part.tab && key === part.props.key);
      if (mine) settle(mine, random(2) === 0);
      for (let turns = random(8); turns > 0; turns -= 1) await Promise.resolve();
      leave(part);
      await act(async () => {});
    }),
  };
  const often =
    "mount mount pass answer answer answer message messages key seed away clear write set lateCall clock";
  const names = [...Object.keys(events), ...often.split(" ")];

  /** After these a paused part may show less. A part that was away returns after a sign-out, too. */
  const changesAll = new Set(["clear", "return"]);
  const check = (name: string, most: number) => {
    // Each of a few parts and calls may ask for one, and a failure is tried again after a second.
    for (const count of reads.values()) must(count <= most, `${count} reads of a key in one step`);
    reads = new Map();
    for (const part of parts) {
      if (part.isAway || !part.handle) continue;
      handles.push(part.handle);
      const { tab, props, last } = part;
      const { data, error, updatedAt, checkedAt } = part.handle.poll;
      const screen = { data, error, updatedAt, checkedAt };
      part.last = screen;
      const isNew = data !== undefined && data.turn !== last?.data?.turn;
      if (data) {
        must(turnOf(tab, data) > tab.cleared, "data from before the sign-out");
        const isOwn = !data.isFromApp && data.tab === tab.index;
        must(!isOwn || data.person === tab.person, "data of somebody who signed out");
      }
      if (isNew)
        must(turnOf(tab, data) > cutOf(tab, data.key), "data from before a write came back");
      if (isNew) must(data.key === props.key, "data of another key that it had not shown");
      if (error instanceof Failure) {
        must(error.turn > tab.cleared, "a failure from before the sign-out");
        if (data?.key === props.key) must(error.turn >= data.turn, "an old failure");
      }
      if (props.isPaused && last && part !== touched && !changesAll.has(name)) {
        expect(screen).toEqual(last);
      }
      if (data && data.key === last?.data?.key) {
        // The app's data from the same moment as a read cannot be told to be older or newer.
        const isApp = data.isFromApp || last.data.isFromApp;
        const isTie = isApp && Math.abs(data.at - last.data.at) < 3;
        // Nor can data whose time was of a clock that was set since.
        const isLost = last.data.isFromApp && last.data.steps !== clockSteps;
        must(turnOf(tab, data) >= last.data.turn || isTie || isLost, "older data came back");
      }
    }
    for (const request of live()) {
      const { tab, key } = request;
      const isTwice = live().some(
        (other) => other !== request && other.tab === tab && other.key === key,
      );
      must(!isTwice, "two reads at once");
      if (!isUsed(tab, key)) must(tab.ahead.has(key), "a read that nobody wants");
    }
    for (const tab of tabs) {
      for (const key of tab.ahead) {
        const isRead = live().some((request) => request.tab === tab && request.key === key);
        if (isUsed(tab, key) || !isRead) tab.ahead.delete(key);
      }
    }
  };

  for (let step = 0; step < steps; step += 1) {
    const name = one(names);
    trail.push(name);
    const from = Date.now();
    touched = null;
    await events[name]?.();
    // A late promise may still be at work.
    await act(async () => {});
    check(name, 5 + (Date.now() - from) / 1000);
  }

  // The servers answer again and the tabs are looked at, so every poll has to go on.
  trail.push("rest");
  isOffline = false;
  if (isHidden) await setHidden(false);
  for (const part of parts) {
    part.isAway = false;
    part.draw();
  }
  check("return", 5);
  const from = next();
  for (let round = 0; round < 60; round += 1) {
    await act(async () => {
      for (const request of live()) settle(request, true);
    });
    await deliver();
    await pass(5000);
    check("rest", 5);
  }
  must(
    reloads.every(({ is }) => is === "ended"),
    "a reload or a write never ended",
  );
  for (const { props, handle } of parts) {
    const poll = handle?.poll;
    if (props.isPaused) continue;
    // What reads only once may have failed.
    const hasFailed = props.every === null && poll?.error !== null;
    must(hasFailed || poll?.data?.key === props.key, "a part never got its data");
    if (props.every === null) continue;
    must((poll?.data?.turn ?? 0) > from, "a poll stopped");
    must(poll?.error === null, "a failure stayed");
  }
  for (const part of [...parts]) leave(part);
  await act(async () => {});
  for (const end of ends) end();
  must(live().length === 0, "a read outlived the page");
  const { length } = requests;
  const waits = spyOn(globalThis, "setTimeout");
  await pass(3_600_000);
  must(
    waits.mock.calls.length === 0 && requests.length === length,
    "the page went on after it closed",
  );
  waits.mockRestore();
}

/** `PERGOLA_SEEDS=5000` for a long run. */
const SEEDS = Number(process.env.PERGOLA_SEEDS ?? 300);
const FIRST = Number(process.env.PERGOLA_SEED ?? 1);
test(
  "any order of events leaves screens that the rule allows, and every reload ends",
  async () => {
    for (let seed = FIRST; seed < FIRST + SEEDS; seed += 1) await world(seed, 60);
  },
  SEEDS * 1000,
);
