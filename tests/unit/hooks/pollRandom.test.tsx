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
import { pass, pretend, setHidden, wrapper } from "./pollKit";

pretend();
pretendChannel();

/**
 * What a read or the app brings: for which key, and its place in the order of all that happened. The clock
 * may read the same for many events in a row, so it cannot tell them apart.
 */
interface Data {
  key: string;
  turn: number;
  /** In whole milliseconds, which is all that the app knows of its data. */
  at: number;
  isFromApp: boolean;
}
interface Request extends Data {
  tab: Tab;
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
  poll: Poll<Data> | null;
  /** The key that `poll` is of, which a hidden part may have left since. */
  pollKey: string;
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
 * that arrive in any order or never. Many steps take no time at all.
 *
 * What is checked after each: nothing from before a sign-out is on any screen, and nothing from before a
 * write unless it was on that screen already.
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
  const moments = [{ turn: 0, at: Date.now() - 60_000 }];

  const requests: Request[] = [];
  const parts: Part[] = [];
  const reloads: { is: string }[] = [];
  const ends: (() => void)[] = [];
  const tabs = Array.from({ length: 3 }, (): Tab => {
    const cache = createPollCache();
    ends.push(shareTabs(cache, "robin"));
    return { cache, cleared: -1, written: -1, writes: {}, ahead: new Set() };
  });
  const cutOf = (tab: Tab, key: string) => Math.max(tab.written, tab.writes[key] ?? -1);
  const live = () => requests.filter(({ isOpen, signal }) => isOpen && !signal.aborted);
  const readFor =
    (tab: Tab, key: string) =>
    ({ signal }: PollContext) =>
      new Promise<Data>((resolve, reject) => {
        const data = { key, turn: next(), at: Date.now(), isFromApp: false };
        requests.push({ ...data, tab, signal, isOpen: true, resolve, reject });
      });
  const settle = (request: Request, works: boolean) => {
    request.isOpen = false;
    const { key, turn: began, at, isFromApp } = request;
    if (works) request.resolve({ key, turn: began, at, isFromApp });
    else request.reject(Object.assign(new Failure("offline"), { turn: began }));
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
  const reload = (part: Part) => waitFor(part.poll?.reload());
  const fresh = (key: string) => {
    const now = { turn: next(), at: Date.now() };
    moments.push(now);
    const { turn: began, at } = random(2) === 0 ? now : one(moments);
    // The time is all that tells the app's data apart, so that of two keys never has the same.
    return { data: { key, turn: began, at, isFromApp: true }, at: key === "a" ? at : at - 0.5 };
  };
  const mount = (tab: Tab, props: Props) => {
    const part: Part = {
      ...{ tab, props, isAway: false, poll: null, pollKey: props.key, last: null },
      draw: () => {},
      leave: () => view.unmount(),
    };
    const Reader = ({ key: name, isPaused, every, initial }: Props) => {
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
        part.poll = poll;
        part.pollKey = name;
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

  const events: Record<string, () => void | Promise<void>> = {
    mount: () => {
      if (parts.length > 6) return;
      const key = one(KEYS);
      touched = mount(one(tabs), {
        key,
        isPaused: random(4) === 0,
        every: one([null, 5000, 30_000]),
        initial: random(3) === 0 ? fresh(key) : undefined,
      });
    },
    leave: withPart(leave),
    pause: withPart((part) => change(part, { isPaused: !part.props.isPaused })),
    key: withPart((part) => change(part, { key: one(KEYS) })),
    pauseAtKey: withPart((part) => change(part, { key: one(KEYS), isPaused: true })),
    seed: withPart((part) => change(part, { initial: fresh(part.props.key) })),
    seedAtKey: withPart((part) => {
      const key = one(KEYS);
      change(part, { key, initial: fresh(key) });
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
    writeOfPart: withPart((part) => {
      part.tab.writes[part.pollKey] = next();
      return act(async () => waitFor(part.poll?.invalidate()));
    }),
    set: withPart((part) => {
      const key = part.pollKey;
      part.tab.writes[key] = next();
      const data = { key, turn: next(), at: Date.now(), isFromApp: false };
      return act(async () => part.poll?.set(data));
    }),
    clear: () => {
      const tab = one(tabs);
      tab.cleared = tab.written = next();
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
      if (isHidden || parts.length > 6) return;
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
    "mount mount pass answer answer answer message messages key seed away clear write set";
  const names = [...Object.keys(events), ...often.split(" ")];

  /** After these a paused part may show less. A part that was away returns after a sign-out, too. */
  const changesAll = new Set(["clear", "return"]);
  const check = (name: string) => {
    for (const part of parts) {
      if (part.isAway || !part.poll) continue;
      const { tab, props, last } = part;
      const { data, error, updatedAt, checkedAt } = part.poll;
      const screen = { data, error, updatedAt, checkedAt };
      part.last = screen;
      const isNew = data !== undefined && data.turn !== last?.data?.turn;
      if (data) must(data.turn > tab.cleared, "data from before the sign-out");
      if (isNew) must(data.turn > cutOf(tab, data.key), "data from before a write came back");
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
        must(data.turn >= last.data.turn || isTie, "older data came back");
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
    touched = null;
    await events[name]?.();
    // A late promise may still be at work.
    await act(async () => {});
    check(name);
  }

  // The servers answer again and the tabs are looked at, so every poll has to go on.
  trail.push("rest");
  if (isHidden) await setHidden(false);
  for (const part of parts) {
    part.isAway = false;
    part.draw();
  }
  check("return");
  const from = next();
  for (let round = 0; round < 60; round += 1) {
    await act(async () => {
      for (const request of live()) settle(request, true);
    });
    await deliver();
    await pass(5000);
    check("rest");
  }
  must(
    reloads.every(({ is }) => is === "ended"),
    "a reload or a write never ended",
  );
  for (const { props, poll } of parts) {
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
