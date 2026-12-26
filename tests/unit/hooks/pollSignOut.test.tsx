import { describe, expect, test } from "bun:test";
import { act } from "@testing-library/react";
import { createPollCache, type PollCache, type PollOptions } from "../../../index";
import { shareTabs } from "../../../poll";
import { deliver, pretendChannel } from "./channel";
import { pass, poll, pretend, START, server, stepClock } from "./pollKit";

pretend();
pretendChannel();

const once = { every: null } as const;
const nothing = { data: undefined, updatedAt: null, error: null };

describe("what a part kept from before the sign-out does nothing", () => {
  test("in the next one's tabs", async () => {
    const { read, last } = server();
    const [here, there] = [createPollCache(), createPollCache()];
    const end = shareTabs(here, "first");
    const first = poll({ read, cache: here, ...once });
    await last().answer("first");
    const { set } = first.result.current;
    first.unmount();
    end();
    here.clear();
    shareTabs(here, "second");
    shareTabs(there, "second");
    await pass(10);
    const pages = [here, there].map((cache) => poll({ read, cache, ...once }));
    await last().answer("second");
    await deliver();
    act(() => set("first-late"));
    await deliver();
    for (const { result } of pages) expect(result.current.data).toBe("second");
  });

  test.each([
    ["set", null],
    ["reload", null],
    ["invalidate", null],
    ["set", "paused"],
    ["invalidate", "paused"],
  ] as const)("also while the part stays: %s, %p", async (name, paused) => {
    const { reads, read, last } = server();
    const cache = createPollCache();
    const { result, rerender } = poll({ read, cache, ...once });
    await last().answer("first");
    if (paused) rerender({ read: null });
    const before = result.current;
    act(() => cache.clear());
    if (paused) rerender({ read });
    await last().answer("second");
    const { length } = reads;
    await act(async () => {
      if (name === "set") before.set("first-late");
      else await before[name]();
    });
    expect(reads).toHaveLength(length);
    expect(result.current).toMatchObject({ data: "second", refreshing: false });
    // What the part has now works.
    act(() => result.current.set("saved"));
    expect(result.current.data).toBe("saved");
    act(() => void result.current.reload());
    expect(reads).toHaveLength(length + 1);
    act(() => void result.current.invalidate());
    expect(reads).toHaveLength(length + 2);
  });

  test("in a paused part, whose own are new too", async () => {
    const cache = createPollCache();
    const paused = poll({ read: null, cache, ...once });
    const { set } = paused.result.current;
    act(() => cache.clear());
    act(() => set("late"));
    const { read } = server();
    const { result } = poll({ read, cache, ...once });
    expect(result.current.data).toBeUndefined();
    act(() => paused.result.current.set("saved"));
    expect(result.current.data).toBe("saved");
  });
});

describe("data that the app gave before", () => {
  const initial = { data: "first", at: START };
  const cuts: [string, (cache: PollCache) => unknown][] = [
    ["a sign-out", (cache) => cache.clear()],
    ["a write", (cache) => cache.invalidate("a")],
    ["a write to all", (cache) => cache.invalidate(null)],
  ];
  /** How far the clock is set after it, how long until the part returns, and how far the server was ahead. */
  const clocks: [string, { step: number; wait: number; ahead: number }][] = [
    ["was set back", { step: -5000, wait: 10, ahead: 0 }],
    ["was set back a while ago", { step: -5000, wait: 6000, ahead: 0 }],
    ["was set forward", { step: 5000, wait: 10, ahead: 0 }],
    ["is behind the server's", { step: 0, wait: 10, ahead: 5000 }],
    ["was behind the server's a while ago", { step: 0, wait: 9000, ahead: 5000 }],
  ];

  describe.each(cuts)("does not show again after %s", (_, cut) => {
    test.each(clocks)("when the clock %s", async (_name, { step, wait, ahead }) => {
      const seed = { data: "first", at: START + ahead };
      const { reads, read, last } = server();
      const cache = createPollCache();
      const first = poll({ read, cache, ...once, initial: seed });
      expect(first.result.current.data).toBe("first");
      first.unmount();
      await pass(1000);
      cut(cache);
      stepClock(step);
      await pass(wait);
      const second = poll({ read, cache, ...once, initial: seed });
      expect(second.result.current).toMatchObject({ ...nothing, loading: true });
      expect(reads).toHaveLength(1);
      await last().answer("second");
      expect(second.result.current.data).toBe("second");
    });
  });

  describe.each(clocks)(
    "does not show again in a cache that came later, when the clock %s",
    (_, clock) => {
      const { step, wait, ahead } = clock;
      const seed = { data: "first", at: START + ahead };

      test.each(["a", "b"])("while the part is at key %s", async (key) => {
        const { reads, read, last } = server();
        const cache = createPollCache();
        const first = poll({ read, ...once, initial: seed });
        expect(first.result.current.data).toBe("first");
        first.rerender({ cache, key });
        first.unmount();
        await pass(1000);
        cache.clear();
        stepClock(step);
        await pass(wait);
        const { length } = reads;
        const second = poll({ read, cache, ...once, initial: seed });
        expect(second.result.current).toMatchObject({ ...nothing, loading: true });
        expect(reads).toHaveLength(length + 1);
        await last().answer("second");
        expect(second.result.current.data).toBe("second");
      });

      test("while the part stays, away from its key", async () => {
        const { read } = server();
        const cache = createPollCache();
        const { result, rerender } = poll({ read, ...once, initial: seed });
        rerender({ cache });
        rerender({ cache, key: "b" });
        await pass(1000);
        act(() => cache.clear());
        stepClock(step);
        await pass(wait);
        rerender({ cache, key: "a" });
        expect(result.current).toMatchObject({ ...nothing, loading: true });
      });
    },
  );

  test("does not show again by way of another key", async () => {
    const { read, last } = server();
    const cache = createPollCache();
    const { result, rerender } = poll({ read, cache, ...once, initial });
    rerender({ key: "b", initial });
    await pass(1000);
    act(() => cache.clear());
    stepClock(-5000);
    await pass(10);
    rerender({ key: "a", initial });
    expect(result.current).toMatchObject({ ...nothing, loading: true });
    await last().answer("second");
    // What it gives after that does show.
    await pass(6000);
    rerender({ key: "a", initial: { data: "newer", at: START + 2000 } });
    expect(result.current.data).toBe("newer");
  });

  test("is taken after a write even if older data has a later time, of before the clock was set", async () => {
    const { read, last } = server();
    const cache = createPollCache();
    const first = poll({ read, cache, ...once });
    await last().answer("old");
    await act(async () => void cache.invalidate("a"));
    await last().fail(new Error("offline"));
    stepClock(-5000);
    await pass(10);
    const seed = { data: "new", at: START - 4990 };
    const { result } = poll({ read, cache, ...once, initial: seed });
    expect(result.current).toMatchObject({ data: "new", error: null });
    expect(first.result.current).toMatchObject({ data: "new", error: null });
  });

  test("does not replace a newer answer when the clock was set back", async () => {
    const { read, last } = server();
    const cache = createPollCache();
    const first = poll({ read, cache, ...once, initial });
    await pass(1000);
    stepClock(-5000);
    act(() => void first.result.current.reload());
    await last().answer("read");
    first.unmount();
    await pass(10);
    const { result } = poll({ read, cache, ...once, initial });
    expect(result.current.data).toBe("read");
  });
});

describe("a read that fails after a write", () => {
  /** Works once and then fails at once, each time. It stops at fifty, so that a loop ends the test. */
  const failing = () => {
    const count = { reads: 0 };
    const read = async () => {
      count.reads += 1;
      if (count.reads === 1) return "one";
      if (count.reads > 50) return new Promise<string>(() => {});
      throw new Error("offline");
    };
    return { count, read };
  };
  type Page = ReturnType<typeof poll>;
  const writes: [string, (page: Page, cache: PollCache) => Promise<void>][] = [
    ["invalidate()", (page) => page.result.current.invalidate()],
    ["the cache's invalidate(key)", (_, cache) => cache.invalidate("a")],
    ["the cache's invalidate(null)", (_, cache) => cache.invalidate(null)],
  ];
  const open = async (options: Partial<PollOptions<string>>, parts = 1) => {
    const { count, read } = failing();
    const cache = createPollCache();
    const pages = Array.from({ length: parts }, () => poll({ read, cache, ...options }));
    await pass(0);
    expect(count.reads).toBe(1);
    return { count, cache, pages, page: pages[0] as Page };
  };

  describe.each(writes)("by %s", (_, write) => {
    test.each([1, 3])("is not tried again without an interval, with %p parts", async (parts) => {
      const { count, cache, page, pages } = await open(once, parts);
      await act(async () => void write(page, cache));
      expect(count.reads).toBe(2);
      await pass(3_600_000);
      expect(count.reads).toBe(2);
      for (const { result } of pages) {
        expect(result.current).toMatchObject({ data: "one", refreshing: false });
        expect(result.current.error?.message).toBe("offline");
      }
    });

    test("waits for the interval, and at least a second", async () => {
      for (const [every, wait] of [
        [30_000, 30_000],
        [0, 1000],
      ] as const) {
        const { count, read } = failing();
        const cache = createPollCache();
        const page = poll({ read, cache, every });
        await act(async () => {});
        const { reads } = count;
        await act(async () => void write(page, cache));
        const after = count.reads;
        expect(after - reads).toBeLessThanOrEqual(1);
        await pass(wait - 1);
        expect(count.reads).toBe(after);
        await pass(1);
        expect(count.reads).toBe(after + 1);
        page.unmount();
        await pass(0);
      }
    });

    test("fails once for who waits for it", async () => {
      const { count, cache, page } = await open(once);
      let reason: unknown;
      await act(async () => {
        await write(page, cache).catch((error: unknown) => {
          reason = error;
        });
      });
      expect(reason).toEqual(new Error("offline"));
      expect(count.reads).toBe(2);
    });
  });

  test("is not tried again and again between tabs that share", async () => {
    const { count, read } = failing();
    const pages = [createPollCache(), createPollCache()].map((cache) => {
      shareTabs(cache, "robin");
      return { cache, page: poll({ read, cache, every: 30_000 }) };
    });
    for (let turn = 0; turn < 5; turn += 1) await deliver();
    await pass(1);
    const { reads } = count;
    for (const { cache } of pages) await act(async () => void cache.invalidate(null));
    for (let turn = 0; turn < 20; turn += 1) await deliver();
    expect(count.reads - reads).toBeLessThanOrEqual(2);
    await pass(29_000);
    await deliver();
    expect(count.reads - reads).toBeLessThanOrEqual(2);
  });

  test("leaves the old data out for a part that appears, which shows the failure", async () => {
    const { count, cache, page } = await open(once);
    await act(async () => void page.result.current.invalidate());
    const { result } = poll({ read: async () => "never", cache, ...once });
    await pass(0);
    expect(result.current).toMatchObject({ data: undefined, loading: false });
    expect(result.current.error?.message).toBe("offline");
    expect(count.reads).toBe(2);
  });
});
