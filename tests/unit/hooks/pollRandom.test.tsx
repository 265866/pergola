import { expect, spyOn, test } from "bun:test";
import { act, type RenderHookResult, renderHook } from "@testing-library/react";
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

/** What a read or the app brings: for which key, and the moment it is from. */
interface Data {
  key: string;
  at: number;
  seed: boolean;
}
interface Request {
  tab: Tab;
  key: string;
  at: number;
  signal: AbortSignal;
  open: boolean;
  resolve: (data: Data) => void;
  reject: (error: Error) => void;
}
interface Tab {
  cache: PollCache;
  /** Since when nothing older may appear, for each key. */
  cut: Record<string, number>;
  /** The newest data seen of each key. */
  seen: Record<string, number>;
  cleared: number;
  ahead: Set<string>;
}
interface Props {
  key: string;
  isPaused: boolean;
  every: number | null;
  initial: { data: Data; at: number } | undefined;
}
interface Part {
  tab: Tab;
  props: Props;
  view: RenderHookResult<Poll<Data>, Props>;
}
class Failure extends Error {
  at = performance.now();
}

const KEYS = ["a", "b"];
const TIMEOUT = 40_000;
/** The provider's clock may be this much behind, and the moment of the app's data is known no better. */
const CLOCK = 1000;
const now = () => performance.now();

/**
 * Three tabs, with parts that come, go, pause and change their key, and writes, sign-outs, reloads, data
 * from the app, hidden tabs, and answers and messages that arrive in any order or never. After each step
 * the screens have to be ones that the rule in `pollEntry.ts` allows.
 */
async function world(seed: number, steps: number): Promise<void> {
  let state = seed * 7919 + 1;
  const random = (below: number) => {
    state = (state * 48271) % 2147483647;
    return state % below;
  };
  const one = <T,>(list: readonly T[]) => list[random(list.length)] as T;

  const requests: Request[] = [];
  const parts: Part[] = [];
  const reloads: { is: string }[] = [];
  const ends: (() => void)[] = [];
  const tabs = Array.from({ length: 3 }, (): Tab => {
    const cache = createPollCache();
    ends.push(shareTabs(cache, "robin"));
    return { cache, cut: {}, seen: {}, cleared: Number.NEGATIVE_INFINITY, ahead: new Set() };
  });
  const live = () => requests.filter(({ open, signal }) => open && !signal.aborted);
  const readFor =
    (tab: Tab, key: string) =>
    ({ signal }: PollContext) =>
      new Promise<Data>((resolve, reject) => {
        requests.push({ tab, key, at: now(), signal, open: true, resolve, reject });
      });
  const settle = (request: Request, works: boolean) => {
    request.open = false;
    if (works) request.resolve({ key: request.key, at: request.at, seed: false });
    else request.reject(Object.assign(new Failure("offline"), { at: request.at }));
  };
  const settleOne = (works: boolean) => {
    if (live().length > 0) settle(one(live()), works);
  };
  const reload = (part: Part) => {
    const entry = { is: "waiting" };
    reloads.push(entry);
    const end = () => {
      entry.is = "ended";
    };
    part.view.result.current.reload().then(end, end);
  };
  const fresh = (key: string) => {
    const at = now() - random(30_000);
    return { data: { key, at, seed: true }, at: Date.now() - (now() - at) };
  };
  const mount = () => {
    const tab = one(tabs);
    const key = one(KEYS);
    const props: Props = {
      key,
      isPaused: random(4) === 0,
      every: one([null, 5000, 30_000]),
      initial: random(3) === 0 ? fresh(key) : undefined,
    };
    const hook = ({ key: name, isPaused, every, initial }: Props) =>
      usePoll<Data>({
        key: name,
        read: isPaused ? null : readFor(tab, name),
        every,
        initial,
        cache: tab.cache,
        timeout: TIMEOUT,
      });
    const reactStrictMode = random(2) === 0;
    const view = renderHook(hook, { wrapper, initialProps: props, reactStrictMode });
    parts.push({ tab, props, view });
  };
  const change = (part: Part, props: Partial<Props>) => {
    part.props = { ...part.props, ...props };
    part.view.rerender(part.props);
  };
  const leave = (part: Part) => {
    parts.splice(parts.indexOf(part), 1);
    part.view.unmount();
  };

  let touched: Part | null = null;
  const withPart = (work: (part: Part) => void | Promise<void>) => async () => {
    if (parts.length === 0) return;
    touched = one(parts);
    await work(touched);
  };
  const isUsed = (tab: Tab, key: string) =>
    parts.some((part) => part.tab === tab && part.props.key === key && !part.props.isPaused);
  let isHidden = false;
  const events: Record<string, () => void | Promise<void>> = {
    mount: () => (parts.length < 7 ? mount() : undefined),
    leave: withPart(leave),
    pause: withPart((part) => change(part, { isPaused: !part.props.isPaused })),
    key: withPart((part) => change(part, { key: one(KEYS), initial: undefined })),
    seed: withPart((part) => change(part, { initial: fresh(part.props.key) })),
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
      for (const name of key === null ? KEYS : [key]) tab.cut[name] = now();
      return act(async () => tab.cache.invalidate(key));
    },
    writeOfPart: withPart((part) => {
      part.tab.cut[part.props.key] = now();
      return act(async () => part.view.result.current.invalidate());
    }),
    clear: () => {
      const tab = one(tabs);
      tab.cleared = now();
      tab.seen = {};
      for (const key of KEYS) tab.cut[key] = now();
      return act(async () => tab.cache.clear());
    },
    prefetch: () => {
      const [tab, key] = [one(tabs), one(KEYS)];
      if (!isUsed(tab, key)) tab.ahead.add(key);
      tab.cache.prefetch(key, readFor(tab, key));
    },
    hide: () => {
      isHidden = !isHidden;
      return setHidden(isHidden);
    },
    message: () => deliver(1),
    messages: () => deliver(),
    lost: () => void Channel.waiting.splice(random(3), 1),
    pass: () => pass(1 + random(8000)),
    passLong: () => pass(1 + random(50_000)),
    answer: () => act(async () => settleOne(true)),
    fail: () => act(async () => settleOne(false)),
    late: () =>
      act(async () => {
        const given = requests.filter(({ open, signal }) => open && signal.aborted);
        if (given.length > 0) settle(one(given), random(2) === 0);
      }),
    // The part leaves while the answer is on its way through the promises.
    answerAndLeave: withPart(async (part) => {
      const mine = live().find(({ tab, key }) => tab === part.tab && key === part.props.key);
      if (mine) settle(mine, random(2) === 0);
      for (let turns = random(8); turns > 0; turns -= 1) await Promise.resolve();
      leave(part);
      await pass(0);
    }),
  };
  const often = [
    "prefetch",
    "mount",
    "pass",
    "pass",
    "answer",
    "answer",
    "answer",
    "message",
    "messages",
  ];
  const names = [...Object.keys(events), ...often];

  const look = ({ view }: Part) => {
    const { data, error, updatedAt, checkedAt } = view.result.current;
    return { data, error, updatedAt, checkedAt };
  };
  const trail: string[] = [];
  const must = (holds: boolean, what: string) => {
    if (!holds) throw new Error(`seed ${seed}: ${what}\n${trail.join(" ")}`);
  };
  const check = (before: Map<Part, ReturnType<typeof look>>, name: string) => {
    for (const part of parts) {
      const { tab, props } = part;
      const [was, is] = [before.get(part), look(part)];
      const { data } = is;
      const isNew = was === undefined || was.data !== data;
      if (data && data.key === props.key && !data.seed) {
        must(data.at >= (tab.cleared ?? 0), "data from before the sign-out");
        const cut = tab.cut[data.key] ?? Number.NEGATIVE_INFINITY;
        if (isNew && was && part !== touched) must(data.at >= cut, "data from before a write");
      }
      if (props.isPaused && was && part !== touched && name !== "clear") {
        expect(is).toEqual(was);
      }
      if (props.isPaused || !data || data.key !== props.key) continue;
      // The app's data from before a write is only shown by the part that was given it.
      if (data.seed && data.at <= (tab.cut[data.key] ?? Number.NEGATIVE_INFINITY)) continue;
      const seen = tab.seen[props.key] ?? Number.NEGATIVE_INFINITY;
      must(data.at >= (data.seed ? seen - CLOCK : seen), "older data came back");
      tab.seen[props.key] = data.at;
      if (is.error instanceof Failure) must(is.error.at >= data.at, "an old failure");
    }
    for (const tab of tabs) {
      for (const key of KEYS) {
        const running = live().filter((request) => request.tab === tab && request.key === key);
        must(running.length <= 1, "two reads at once");
        if (isUsed(tab, key) || running.length === 0) tab.ahead.delete(key);
        else must(tab.ahead.has(key), "a read that nobody wants");
      }
    }
  };

  for (let step = 0; step < steps; step += 1) {
    const before = new Map(parts.map((part) => [part, look(part)]));
    const name = one(names);
    trail.push(name);
    touched = null;
    await events[name]?.();
    // A timer or a late promise may still be at work.
    await pass(0);
    check(before, name);
  }

  // The servers answer again and the tabs are looked at, so every poll has to go on.
  trail.push("rest");
  if (isHidden) await setHidden(false);
  const from = now();
  for (let turn = 0; turn < 60; turn += 1) {
    await act(async () => {
      for (const request of live()) settle(request, true);
    });
    await deliver();
    await pass(5000);
  }
  must(
    reloads.every(({ is }) => is === "ended"),
    "a reload never ended",
  );
  for (const { props, view } of parts) {
    if (props.isPaused || props.every === null) continue;
    must((view.result.current.data?.at ?? 0) > from, "a poll stopped");
    must(view.result.current.error === null, "a failure stayed");
  }
  for (const part of [...parts]) leave(part);
  await pass(0);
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
