import { expect, jest, test } from "bun:test";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { createPollCache, PergolaProvider, usePoll } from "../../../index";
import { shareTabs, useWatched } from "../../../poll";

const wrapper = ({ children }: { children: ReactNode }) => (
  <PergolaProvider now={() => Date.now()}>{children}</PergolaProvider>
);

/** One tab: a cache of its own, joined to the others by the browser's real channel. */
function tab(name: string, every: number, answer: () => unknown) {
  const cache = createPollCache();
  const end = shareTabs(cache, name);
  let reads = 0;
  const read = async () => {
    reads += 1;
    return answer();
  };
  const view = renderHook(() => usePoll({ key: "a", read, every, cache }), { wrapper });
  return {
    reads: () => reads,
    now: () => view.result.current,
    cache,
    close: () => {
      view.unmount();
      end();
    },
  };
}
const wait = (milliseconds: number) =>
  act(async () => void (await new Promise((resolve) => setTimeout(resolve, milliseconds))));

test("open tabs read as one, all show the same, and another takes over when one closes", async () => {
  let turn = 0;
  const answer = () => {
    turn += 1;
    return { turn };
  };
  const tabs = [tab("one", 100, answer), tab("one", 100, answer), tab("one", 100, answer)];
  await wait(50);
  const before = tabs.map((one) => one.reads());
  await wait(1000);
  const read = tabs.map((one, index) => one.reads() - (before[index] ?? 0));
  // Alone, each would read about ten times.
  expect(read.reduce((sum, one) => sum + one, 0)).toBeLessThanOrEqual(13);
  expect(new Set(tabs.map((one) => JSON.stringify(one.now().data))).size).toBe(1);
  const reader = read.indexOf(Math.max(...read));
  tabs[reader]?.close();
  const rest = tabs.filter((_, index) => index !== reader);
  const then = rest.map((one) => one.reads());
  await wait(600);
  expect(rest.some((one, index) => one.reads() > (then[index] ?? 0))).toBe(true);
  for (const one of rest) one.close();
});

test("a tab that was hidden reads on return only if no other tab has read for it", async () => {
  let hidden = false;
  Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
  const setHidden = (value: boolean) =>
    act(async () => {
      hidden = value;
      document.dispatchEvent(new Event("visibilitychange"));
    });
  const channel = new BroadcastChannel("pergola.poll.hidden");
  const one = tab("hidden", 60_000, () => "read here");
  try {
    await wait(40);
    await setHidden(true);
    channel.postMessage({
      key: "a",
      data: "read there",
      startedAt: performance.timeOrigin + performance.now(),
    });
    await wait(40);
    await setHidden(false);
    expect(one.reads()).toBe(1);
    expect(one.now().data).toBe("read there");
    await act(() => one.now().reload());
    await setHidden(true);
    await setHidden(false);
    await wait(20);
    expect(one.reads()).toBe(3);
  } finally {
    one.close();
    channel.close();
    Reflect.deleteProperty(document, "hidden");
  }
});

test("another name is another person, and a write here beats an older read there", async () => {
  const mine = tab("robin", 60_000, () => "mine");
  const other = tab("kim", 60_000, () => "other");
  await wait(40);
  other.cache.invalidate(null);
  await wait(40);
  expect(mine.now().data).toBe("mine");
  mine.close();
  other.close();

  const channel = new BroadcastChannel("pergola.poll.robin");
  const again = tab("robin", 60_000, () => "after the write");
  await wait(40);
  const early = performance.timeOrigin + performance.now();
  act(() => again.cache.invalidate("a"));
  await wait(20);
  channel.postMessage({ key: "a", data: "before the write", startedAt: early });
  channel.postMessage("noise");
  await wait(40);
  expect(again.now().data).toBe("after the write");
  channel.postMessage({ key: "a", data: "later", startedAt: early + 10_000 });
  await wait(40);
  expect(again.now().data).toBe("later");
  channel.close();
  again.close();
});

test("without the channel, or with data that cannot be sent, each tab reads by itself", async () => {
  const one = tab("functions", 60_000, () => ({ run: () => 1 }));
  await wait(40);
  expect(one.now().error).toBeNull();
  expect(one.reads()).toBe(1);
  one.close();
  const { BroadcastChannel: real } = globalThis;
  Reflect.deleteProperty(globalThis, "BroadcastChannel");
  try {
    shareTabs(createPollCache(), "none")();
  } finally {
    globalThis.BroadcastChannel = real;
  }
});

test("somebody is here until nothing has moved for a while, and again at the first sign", () => {
  jest.useFakeTimers();
  try {
    let draws = 0;
    const { result, unmount } = renderHook(() => {
      draws += 1;
      return useWatched(60_000);
    });
    const pass = (milliseconds: number) =>
      act(() => {
        jest.advanceTimersByTime(milliseconds);
      });
    pass(50_000);
    act(() => void window.dispatchEvent(new Event("pointermove")));
    pass(50_000);
    expect(result.current).toBe(true);
    expect(draws).toBe(1);
    pass(20_000);
    expect(result.current).toBe(false);
    act(() => void document.body.dispatchEvent(new Event("keydown", { bubbles: true })));
    expect(result.current).toBe(true);
    unmount();
  } finally {
    jest.useRealTimers();
  }
});
