import { expect, test } from "bun:test";
import { act } from "@testing-library/react";
import { createPollCache, type PollOptions } from "../../../index";
import { shareTabs } from "../../../poll";
import { Channel, deliver, pretendChannel } from "../hooks/channel";
import { pass, poll, pretend, server, setHidden } from "../hooks/pollKit";

pretend();
pretendChannel();

const EVERY = 10_000;
/** Two open tabs that show the same data, where the first is the next to read. */
async function two(options: Partial<PollOptions<string>> = {}) {
  const open = () => {
    const { reads, read, last } = server();
    const cache = createPollCache();
    const end = shareTabs(cache, "robin");
    const { result, unmount } = poll({ read, cache, every: EVERY, ...options });
    return { reads, last, cache, end, unmount, now: () => result.current };
  };
  const first = open();
  const second = open();
  await second.last().answer("start");
  await pass(1);
  await first.last().answer("start");
  act(() => void first.now().reload());
  await first.last().answer("one");
  await deliver();
  expect(second.now().data).toBe("one");
  first.reads.length = 0;
  second.reads.length = 0;
  return { first, second };
}

test("a slow request is waited for by the other tab, which then shows its answer", async () => {
  const { first, second } = await two();
  await pass(EVERY);
  await deliver();
  await pass(15_000);
  expect([first.reads.length, second.reads.length]).toEqual([1, 0]);
  await first.last().answer("slow");
  await deliver();
  expect(second.now().data).toBe("slow");
  await pass(EVERY);
  await deliver();
  await pass(5000);
  expect([first.reads.length, second.reads.length]).toEqual([2, 0]);
});

test("a tab that says nothing more is waited for no longer than its read may take", async () => {
  const { second } = await two({ timeout: 6000 });
  await pass(EVERY);
  await deliver();
  Channel.open.shift();
  await pass(5900);
  expect(second.reads).toHaveLength(0);
  await pass(200);
  expect(second.reads).toHaveLength(1);
});

test("and never longer than twenty seconds, also when one tab after the other says it reads", async () => {
  const { second } = await two({ timeout: 3_600_000 });
  Channel.waiting = [];
  Channel.open.shift();
  const others = new Channel("pergola.poll.robin");
  const from = performance.now();
  // The second one is due after a fifth more than the interval, and a moment.
  const due = EVERY * 1.2 + 50;
  while (second.reads.length === 0 && performance.now() - from < 120_000) {
    others.postMessage({
      key: "a",
      startedAt: performance.timeOrigin + performance.now(),
      wait: 3_600_000,
    });
    await deliver();
    await pass(1000);
  }
  const waited = performance.now() - from - due;
  expect(waited).toBeGreaterThan(18_000);
  expect(waited).toBeLessThan(21_100);
});

test.each<[string, (tab: Awaited<ReturnType<typeof two>>["first"]) => unknown]>([
  ["fails", (tab) => tab.last().fail(new Error("offline"))],
  ["is given up", (tab) => tab.unmount()],
  ["cannot be passed on", (tab) => tab.last().answer(() => {})],
  ["is in a tab that stops sharing", (tab) => tab.end()],
])("a read that %s leaves it to the other tab at once", async (_, stop) => {
  const { first, second } = await two();
  await pass(EVERY);
  await deliver();
  await pass(4000);
  expect(second.reads).toHaveLength(0);
  await stop(first);
  await pass(0);
  await deliver();
  expect(second.reads).toHaveLength(1);
});

test("a tab that is hidden during its read lets the others go on", async () => {
  await two();
  await pass(EVERY);
  Channel.waiting = [];
  await setHidden(true);
  expect(Channel.waiting.map(({ data }) => Object.keys(data as object))).toEqual([
    ["key", "startedAt"],
  ]);
  // Hidden tabs neither read nor wake up for what others say.
  const others = new Channel("pergola.poll.robin");
  others.postMessage({ key: "a", startedAt: performance.timeOrigin + performance.now(), wait: 9 });
  await deliver();
  Channel.waiting = [];
  await pass(3_600_000);
  expect(Channel.waiting).toEqual([]);
});

test("a read that was heard to begin before a write is old, whatever the clock of its tab says", async () => {
  const { reads, read, last } = server();
  const cache = createPollCache();
  shareTabs(cache, "robin");
  const { result } = poll({ read, cache, every: null });
  await last().answer("start");
  const others = new Channel("pergola.poll.robin");
  // The computer slept for eight hours after this tab was opened, and before that one was.
  const startedAt = performance.timeOrigin + performance.now() + 8 * 3_600_000;
  others.postMessage({ key: "a", startedAt, wait: 20_000 });
  await deliver();
  await pass(100);
  act(() => void cache.invalidate("a"));
  await pass(100);
  others.postMessage({ key: "a", startedAt, data: "before the write" });
  await deliver();
  expect(result.current).toMatchObject({ data: "start", refreshing: true });
  await last().answer("after");
  expect(result.current.data).toBe("after");
  expect(reads).toHaveLength(2);
});

test("a tab that stops sharing no longer waits for the others", async () => {
  const { second } = await two();
  await pass(EVERY);
  await deliver();
  await pass(5000);
  expect(second.reads).toHaveLength(0);
  second.end();
  await pass(0);
  expect(second.reads).toHaveLength(1);
});
