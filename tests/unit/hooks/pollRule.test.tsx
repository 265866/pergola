import { describe, expect, test } from "bun:test";
import { act, render } from "@testing-library/react";
import { createPollCache, type Poll, type PollCache, usePoll } from "../../../index";
import { shareTabs } from "../../../poll";
import type { Cache } from "../../../src/hooks/pollEntry";
import { Channel, deliver, pretendChannel } from "./channel";
import { pass, poll, pretend, START, server, setHidden, wrapper } from "./pollKit";

pretend();
pretendChannel();

const tab = () => {
  const cache = createPollCache();
  shareTabs(cache, "robin");
  return cache;
};
/** What became of a promise. */
const outcome = (promise: Promise<void>) => {
  const seen = { is: "waiting" };
  promise.then(
    () => {
      seen.is = "resolved";
    },
    (error: Error) => {
      seen.is = error.message;
    },
  );
  return seen;
};
const once = { every: null } as const;

describe("data from the app", () => {
  test("is not replaced by a read that began before it, and whoever waits for that is let go", async () => {
    const { reads, read, at } = server();
    const { result, rerender } = poll({ read, ...once });
    const reload = outcome(result.current.reload());
    await pass(30);
    rerender({ initial: { data: "new seed", at: Date.now() } });
    expect(result.current).toMatchObject({ data: "new seed", refreshing: true });
    expect(at(0).signal.aborted).toBe(true);
    await at(0).answer("old first read");
    expect(result.current).toMatchObject({ data: "new seed", updatedAt: START + 30 });
    // The reload was asked for before the seed too, but during that read, so it gets one of its own.
    expect(reads).toHaveLength(2);
    await at(1).answer("reloaded");
    expect(result.current.data).toBe("reloaded");
    expect(reload.is).toBe("resolved");
  });

  test("goes on being read at its interval after it replaced a read", async () => {
    const { reads, read } = server();
    const { rerender } = poll({ read, every: 1000 });
    await pass(30);
    rerender({ initial: { data: "seed", at: Date.now() } });
    await pass(999);
    expect(reads).toHaveLength(1);
    await pass(1);
    expect(reads).toHaveLength(2);
  });

  test("that is older than a running read shows until that read ends", async () => {
    const { read, last } = server();
    const { result, rerender } = poll({ read, ...once });
    await pass(1000);
    rerender({ initial: { data: "saved", at: START - 60_000 } });
    expect(result.current).toMatchObject({ data: "saved", refreshing: true });
    await last().answer("read");
    expect(result.current).toMatchObject({ data: "read", updatedAt: START + 1000 });
  });

  test("from before a write does not show, and is read at once", async () => {
    const { reads, read, last } = server();
    const cache = createPollCache();
    await pass(1000);
    cache.invalidate("a");
    const saved = { data: "before the write", at: START + 500 };
    const { result } = poll({ read, cache, ...once, initial: saved });
    expect(result.current).toMatchObject({ data: undefined, loading: true });
    expect(reads).toHaveLength(1);
    await last().answer("after");
    expect(result.current.data).toBe("after");
    // A write to one key says nothing about another.
    const other = server();
    poll({ read: other.read, cache, ...once, key: "b", initial: saved });
    expect(other.reads).toHaveLength(0);
  });
});

describe("after a write", () => {
  test("the promise ends with the read that has the new data", async () => {
    const cache = createPollCache();
    for (const write of ["part", "cache", "all"]) {
      const { read, last } = server();
      const { result, unmount } = poll({ read, cache, key: write, ...once });
      await last().answer("old");
      let ended = outcome(Promise.resolve());
      await act(async () => {
        const { invalidate } = result.current;
        ended = outcome(
          write === "part" ? invalidate() : cache.invalidate(write === "all" ? null : write),
        );
      });
      expect(ended.is).toBe("waiting");
      await last().answer("new");
      expect([ended.is, result.current.data]).toEqual(["resolved", "new"]);
      unmount();
    }
    await cache.invalidate("nobody uses it");
  });

  test("the promise fails with the read, and may be ignored", async () => {
    const { read, last } = server();
    const { result } = poll({ read, ...once });
    await last().answer("old");
    let ended = outcome(Promise.resolve());
    await act(async () => {
      void result.current.invalidate();
      ended = outcome(result.current.invalidate());
    });
    await last().fail(new Error("offline"));
    expect(ended.is).toBe("offline");
  });

  test("its answer shows at once in every part, over a read that runs and one that comes late", async () => {
    const { reads, read, at, last } = server();
    const cache = createPollCache();
    const [one, two] = [poll({ read, cache, ...once }), poll({ read, cache, ...once })];
    await last().answer("old");
    await pass(1000);
    act(() => void one.result.current.reload());
    expect(reads).toHaveLength(2);
    act(() => one.result.current.set("saved"));
    const saved = { data: "saved", updatedAt: START + 1000, refreshing: false, error: null };
    expect(one.result.current).toMatchObject(saved);
    expect(two.result.current).toMatchObject(saved);
    expect(at(1).signal.aborted).toBe(true);
    await at(1).answer("late");
    expect(one.result.current.data).toBe("saved");
    // Right after an `invalidate` too, whose read is then not needed.
    act(() => {
      void one.result.current.invalidate();
      one.result.current.set("saved again");
    });
    await last().answer("late");
    expect(one.result.current.data).toBe("saved again");
  });

  test("the next read is one interval after it", async () => {
    const { reads, read, last } = server();
    const { result } = poll({ read, every: 10_000 });
    await last().answer("old");
    await pass(9000);
    act(() => result.current.set("saved"));
    await pass(9000);
    expect(reads).toHaveLength(1);
    await pass(1000);
    expect(reads).toHaveLength(2);
  });
});

describe("a reload always ends", () => {
  const seeded = { ...once, initial: { data: "seed", at: START } };

  test.each([
    ["fails", (one: { fail: (error: Error) => void }) => one.fail(new Error("offline"))],
    ["works", (one: { answer: (data: string) => void }) => one.answer("late")],
  ])("when its part leaves just as the read %s", async (_, settle) => {
    // Straight to the promise of the read, because `act` would change the order.
    for (let turns = 0; turns < 8; turns += 1) {
      const cache = createPollCache();
      let end: Parameters<typeof settle>[0] = { fail: () => {}, answer: () => {} } as never;
      let signal: AbortSignal | undefined;
      const read = (context: { signal: AbortSignal }) => {
        ({ signal } = context);
        return new Promise<string>((resolve, reject) => {
          end = { fail: reject, answer: resolve } as never;
        });
      };
      const view = poll({ read, cache, ...seeded });
      let reload = { is: "never asked" };
      act(() => {
        reload = outcome(view.result.current.reload());
      });
      settle(end as never);
      for (let turn = 0; turn < turns; turn += 1) await Promise.resolve();
      view.unmount();
      await pass(0);
      expect(reload.is).not.toBe("waiting");
      if (reload.is === "resolved" && turns < 2) expect(signal?.aborted).toBe(true);
      // Only an answer that nobody was there for has no time.
      expect((cache as Cache).entry("a").get().updatedAt).not.toBeNull();
    }
  });

  test("when it was asked for during a read, and that read is given up", async () => {
    const { read } = server();
    const { result, rerender, unmount } = poll({ read });
    const paused = outcome(result.current.reload());
    rerender({ read: null });
    await pass(0);
    expect(paused.is).toBe("resolved");
    rerender({ read });
    const left = outcome(result.current.reload());
    unmount();
    await pass(0);
    expect(left.is).toBe("resolved");
  });
});

describe("another tab", () => {
  test.each([["a"], [null]])("cannot bring back what a write replaced: %p", async (key) => {
    const there = server();
    const here = server();
    poll({ read: there.read, cache: tab(), ...once });
    await pass(10);
    const cache = tab();
    cache.invalidate(key);
    await pass(10);
    const { result } = poll({ read: here.read, cache, ...once });
    await there.last().answer("before write");
    await deliver();
    expect(result.current).toMatchObject({ data: undefined, loading: true });
    await here.last().answer("after write");
    expect(result.current.data).toBe("after write");
  });

  test("a hundred later writes do not make it forget the first", async () => {
    const there = server();
    poll({ read: there.read, cache: tab(), ...once });
    await pass(10);
    const cache = tab();
    cache.invalidate("a");
    for (let index = 0; index < 150; index += 1) cache.invalidate(`other ${index}`);
    await pass(10);
    const { result } = poll({ read: server().read, cache, ...once });
    await there.last().answer("before write");
    await deliver();
    expect(result.current.data).toBeUndefined();
  });

  test.each([
    ["fails", (one: ReturnType<ReturnType<typeof server>["last"]>) => one.fail(new Error("off"))],
    ["works", (one: ReturnType<ReturnType<typeof server>["last"]>) => one.answer("old")],
  ])("that read later counts, also when the older read here then %s", async (_, settle) => {
    const here = server();
    const there = server();
    const mine = poll({ read: here.read, cache: tab(), every: 1000 });
    const reload = outcome(mine.result.current.reload());
    await pass(10);
    poll({ read: there.read, cache: tab(), ...once });
    await there.last().answer("from peer");
    await deliver();
    expect(here.at(0).signal.aborted).toBe(true);
    const { updatedAt } = mine.result.current;
    await settle(here.at(0));
    expect(mine.result.current).toMatchObject({ data: "from peer", error: null, updatedAt });
    // The reload is read for by itself.
    expect(here.reads).toHaveLength(2);
    await here.at(1).answer("mine");
    expect(reload.is).toBe("resolved");
  });

  test("leaves the wait as it is when the older read here then ends", async () => {
    const here = server();
    const there = server();
    poll({ read: here.read, cache: tab(), every: 1000 });
    await pass(10);
    poll({ read: there.read, cache: tab(), ...once });
    await there.last().answer("from peer");
    await deliver();
    await pass(500);
    await here.at(0).fail(new Error("off"));
    // A follower waits longer than the thousand it asked for.
    await pass(600);
    expect(here.reads).toHaveLength(1);
    await pass(200);
    expect(here.reads).toHaveLength(2);
  });

  test("whose clock is ahead does not hold back what is read here later", async () => {
    const { read, last } = server();
    const cache = tab();
    const { result } = poll({ read, cache, every: 1000 });
    await last().answer("mine");
    await pass(10);
    const now = performance.timeOrigin + performance.now();
    new Channel("pergola.poll.robin").postMessage({
      key: "a",
      data: "theirs",
      startedAt: now + 8 * 3_600_000,
    });
    await deliver();
    expect(result.current.data).toBe("theirs");
    await pass(2000);
    await last().answer("mine again");
    expect(result.current.data).toBe("mine again");
  });
});

describe("a part that is paused", () => {
  const Pair = ({ cache, read, on, out }: PairProps) => {
    const active = usePoll({ key: "a", read, ...once, cache });
    out.paused = usePoll({ key: "a", read: on ? read : null, ...once, cache });
    out.active = active;
    return null;
  };
  interface PairProps {
    cache: PollCache;
    read: ReturnType<typeof server>["read"];
    on: boolean;
    out: { active?: Poll<string>; paused?: Poll<string> };
  }

  test("reads nothing, and keeps its screen while others go on", async () => {
    const { reads, read, last } = server();
    const cache = createPollCache();
    const out: PairProps["out"] = {};
    const page = render(<Pair cache={cache} read={read} on out={out} />, { wrapper });
    await last().answer("first");
    page.rerender(<Pair cache={cache} read={read} on={false} out={out} />);
    await act(async () => out.paused?.reload());
    expect(reads).toHaveLength(1);
    act(() => void out.active?.reload());
    expect(out.active).toMatchObject({ data: "first", refreshing: true });
    expect(out.paused).toMatchObject({ data: "first", refreshing: false });
    await last().answer("second");
    expect(out.active?.data).toBe("second");
    expect(out.paused?.data).toBe("first");
    act(() => void out.active?.reload());
    await last().fail(new Error("offline"));
    expect(out.active?.error?.message).toBe("offline");
    expect(out.paused).toMatchObject({ data: "first", error: null });
    page.rerender(<Pair cache={cache} read={read} on out={out} />);
    expect(out.paused).toMatchObject({ data: "second" });
  });

  test("lets go of its data at the sign-out, and takes new data from the app", async () => {
    const { read, last } = server();
    const cache = createPollCache();
    const active = poll({ read, cache, ...once });
    const { result, rerender } = poll({ read: null, cache, ...once });
    expect(result.current).toMatchObject({ data: undefined, loading: false });
    await last().answer("first");
    expect(result.current.data).toBeUndefined();
    await pass(10);
    rerender({ initial: { data: "from the app", at: Date.now() } });
    expect(result.current.data).toBe("from the app");
    await act(async () => cache.clear());
    expect(result.current.data).toBeUndefined();
    await last().answer("somebody else's");
    expect(active.result.current.data).toBe("somebody else's");
    expect(result.current.data).toBeUndefined();
  });

  test("does not take what another tab read", async () => {
    const here = server();
    const there = server();
    const { result, rerender } = poll({ read: here.read, cache: tab(), ...once });
    await here.last().answer("here");
    rerender({ read: null });
    await pass(10);
    poll({ read: there.read, cache: tab(), ...once });
    await there.last().answer("later from peer");
    await deliver();
    expect(result.current).toMatchObject({ data: "here", updatedAt: START });
    rerender({ read: here.read });
    expect(result.current.data).toBe("later from peer");
  });

  test("does not cost the others a read in strict mode", async () => {
    const { reads, read, last } = server();
    const cache = createPollCache();
    const Active = () => void usePoll({ key: "a", read, ...once, cache });
    const Paused = () => void usePoll({ key: "a", read: null, ...once, cache });
    render(
      <>
        <Active />
        <Paused />
      </>,
      { wrapper, reactStrictMode: true },
    );
    await pass(0);
    expect(reads.map(({ signal }) => signal.aborted)).toEqual([false]);
    await last().answer("once");
  });

  test("shows a read ahead that was made for its key only once it goes on", async () => {
    const { reads, read, last } = server();
    const cache = createPollCache();
    cache.prefetch("a", read);
    const { result, rerender } = poll({ read: null, cache, ...once });
    await pass(0);
    expect(last().signal.aborted).toBe(false);
    await last().answer("ahead");
    expect(result.current).toMatchObject({ data: undefined, loading: false });
    rerender({ read });
    expect(result.current.data).toBe("ahead");
    expect(reads).toHaveLength(1);
  });
});

test("a read ahead goes with the part that took it over", async () => {
  const { read, last } = server();
  const cache = createPollCache();
  cache.prefetch("a", read);
  poll({ read, cache, ...once }).unmount();
  await pass(0);
  expect(last().signal.aborted).toBe(true);
});

test("a tab that was hidden does not drop another tab's newer answer on return", async () => {
  const here = server();
  const there = server();
  const { result } = poll({ read: here.read, cache: tab(), every: 1000 });
  await here.last().answer("one");
  await setHidden(true);
  await pass(5000);
  poll({ read: there.read, cache: tab(), ...once });
  await there.last().answer("two");
  await deliver();
  await setHidden(false);
  expect(here.reads).toHaveLength(1);
  expect(result.current.data).toBe("two");
});

test("data from the app that is older by less than a second does not replace a newer answer", async () => {
  const { read, last } = server();
  const { result, rerender } = poll({ read, every: null });
  await last().answer("first");
  await pass(900);
  act(() => void result.current.reload());
  await last().answer("read at 900");
  await pass(50);
  // The clock that parts show has stood still since the start.
  rerender({ initial: { data: "read at 600", at: START + 600 } });
  await pass(0);
  expect(result.current.data).toBe("read at 900");
  rerender({ initial: { data: "read at 940", at: START + 940 } });
  await pass(0);
  expect(result.current.data).toBe("read at 940");
});
