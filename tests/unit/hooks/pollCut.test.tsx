import { describe, expect, test } from "bun:test";
import { act, render } from "@testing-library/react";
import { Activity } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { createPollCache, type PollCache, type PollOptions, usePoll } from "../../../index";
import { shareTabs } from "../../../poll";
import { elapsed } from "../../../src/hooks/pollEntry";
import { Channel, deliver, pretendChannel } from "./channel";
import { pass, poll, pretend, START, server, wrapper } from "./pollKit";

pretend();
pretendChannel();

const once = { every: null } as const;
const nothing = { data: undefined, updatedAt: null, error: null };

/** What a sign-out and a write to everything have in common: nothing older comes onto a screen. */
const CUTS: [string, (cache: PollCache) => void][] = [
  ["a sign-out", (cache) => cache.clear()],
  ["a write to all", (cache) => void cache.invalidate(null)],
];

describe("a part that shows another key's data", () => {
  test("loses it at the sign-out while it is paused", async () => {
    const { read, last } = server();
    const cache = createPollCache();
    const { result, rerender } = poll({ read, cache, ...once });
    await last().answer("cached");
    rerender({ key: "b", read: null });
    expect(result.current).toMatchObject({ data: "cached", refreshing: false });
    act(() => cache.clear());
    expect(result.current).toMatchObject(nothing);
  });

  test("shows its own screen under the new key and not what others read since", async () => {
    const { read, last } = server();
    const cache = createPollCache();
    const mine = poll({ read, cache, ...once });
    const other = poll({ read, cache, ...once });
    await last().answer("one");
    mine.rerender({ read: null });
    act(() => void other.result.current.reload());
    await last().answer("two");
    mine.rerender({ read: null, key: "b" });
    expect(mine.result.current.data).toBe("one");
    expect(other.result.current.data).toBe("two");
  });
});

/** A part that React hides: it keeps its state and has no effects meanwhile. */
function Hideable({ isHidden, options }: { isHidden: boolean; options: PollOptions<string> }) {
  return (
    <Activity mode={isHidden ? "hidden" : "visible"}>
      <Shown options={options} />
    </Activity>
  );
}
function Shown({ options }: { options: PollOptions<string> }) {
  return <p>{usePoll(options).data}</p>;
}

describe.each(CUTS)("after %s", (_, cut) => {
  test("a hidden part whose key was forgotten takes nothing older from another tab", async () => {
    const cache = createPollCache();
    shareTabs(cache, "robin");
    const { read, last } = server();
    const options = { key: "k", read, cache, ...once };
    const page = render(<Hideable options={options} isHidden={false} />, { wrapper });
    await last().answer("mine");
    page.rerender(<Hideable options={options} isHidden />);
    await pass(10);
    const startedAt = performance.timeOrigin + performance.now();
    await pass(10);
    for (let index = 0; index < 110; index += 1) cache.prefetch(`${index}`, async () => index);
    await pass(10);
    await act(async () => cut(cache));
    await pass(10);
    page.rerender(<Hideable options={options} isHidden={false} />);
    await pass(10);
    const before = page.container.textContent;
    new Channel("pergola.poll.robin").postMessage({ key: "k", startedAt, data: "old-other-tab" });
    await deliver();
    expect(page.container.textContent).toBe(before);
    await last().answer("new");
    expect(page.container.textContent).toBe("new");
  });

  test("the app's older data does not show again, by another key or by a new part", async () => {
    const { read, last } = server();
    const cache = createPollCache();
    const initial = { data: "saved", at: START };
    const first = poll({ read, cache, ...once, initial });
    expect(first.result.current.data).toBe("saved");
    first.rerender({ key: "b", initial });
    await last().answer("b's");
    await pass(10);
    await act(async () => cut(cache));
    await last().answer("b's again");
    first.rerender({ key: "a", initial });
    expect(first.result.current).toMatchObject({ data: "b's again", refreshing: true });
    first.unmount();
    const second = poll({ read, cache, ...once, initial });
    expect(second.result.current).toMatchObject({ ...nothing, loading: true });
    await last().answer("new");
    expect(second.result.current.data).toBe("new");
  });

  test("a part that appears does not show what was read before", async () => {
    const { reads, read, last } = server();
    const cache = createPollCache();
    const first = poll({ read, cache, ...once });
    await last().answer("before");
    first.unmount();
    await pass(10);
    cut(cache);
    const { result } = poll({ read, cache, ...once });
    expect(result.current).toMatchObject({ ...nothing, loading: true });
    expect(reads).toHaveLength(2);
    const paused = poll({ read: null, cache, ...once });
    expect(paused.result.current).toMatchObject({ ...nothing, loading: false });
    await last().answer("after");
    expect(result.current.data).toBe("after");
  });

  test("a new read counts although the clock has not moved", async () => {
    const { read, last } = server();
    const cache = createPollCache();
    const { result } = poll({ read, cache, ...once });
    await act(async () => cut(cache));
    await act(async () => cut(cache));
    await last().answer("after");
    expect(result.current.data).toBe("after");
    await act(async () => cache.clear());
    expect(result.current.data).toBeUndefined();
  });
});

test("a write to one key refuses the app's older data for it, and only for it", async () => {
  const { read, last } = server();
  const cache = createPollCache();
  await pass(1000);
  cache.invalidate("a");
  const saved = { data: "before the write", at: START + 500 };
  const { result, rerender } = poll({ read, cache, ...once, initial: saved });
  expect(result.current).toMatchObject({ ...nothing, loading: true });
  rerender({ initial: { ...saved, at: START + 600 } });
  expect(result.current.data).toBeUndefined();
  await last().answer("after");
  expect(result.current.data).toBe("after");
  const other = server();
  const b = poll({ read: other.read, cache, ...once, key: "b", initial: saved });
  expect(b.result.current.data).toBe("before the write");
  expect(other.reads).toHaveLength(0);
});

test("a write leaves what is on the screen until the new answer comes", async () => {
  const { read, last } = server();
  const cache = createPollCache();
  const live = poll({ read, cache, ...once });
  await last().answer("before");
  const paused = poll({ read: null, cache, ...once });
  await act(async () => void cache.invalidate("a"));
  expect(live.result.current).toMatchObject({ data: "before", refreshing: true });
  expect(paused.result.current).toMatchObject({ data: "before", refreshing: false });
  // The one that appears now has no such screen.
  const late = poll({ read, cache, ...once });
  expect(late.result.current).toMatchObject({ ...nothing, loading: true });
  await last().answer("after");
  for (const { result } of [live, late]) expect(result.current.data).toBe("after");
});

test("a part that takes over during a sign-out is reached by the next one", async () => {
  const { read, last } = server();
  const cache = createPollCache();
  const box = document.createElement("div");
  const roots = [createRoot(box), createRoot(document.createElement("div"))] as const;
  const page = <Shown options={{ key: "a", read, cache, ...once }} />;
  await act(async () => roots[1].render(page));
  await last().answer("first");
  // All in one go, so what the first part leaves for later comes after the second one has begun.
  await act(async () => {
    flushSync(() => roots[1].unmount());
    cache.clear();
    flushSync(() => roots[0].render(page));
  });
  await last().answer("second");
  expect(box.textContent).toBe("second");
  await act(async () => cache.clear());
  expect(box.textContent).toBe("");
  await act(async () => roots[0].unmount());
});

describe("moments that read the same", () => {
  test("a running read is older than the app's data", async () => {
    const { read, at } = server();
    const { result, rerender } = poll({ read, ...once });
    rerender({ initial: { data: "seed", at: Date.now() } });
    expect(at(0).signal.aborted).toBe(true);
    await at(0).answer("old");
    expect(result.current).toMatchObject({ data: "seed", refreshing: false });
  });

  test("also when the whole milliseconds of the app's clock make its data look older", async () => {
    const { read, at } = server();
    const { result, rerender } = poll({ read, ...once });
    await pass(1);
    rerender({ initial: { data: "seed", at: START } });
    expect(at(0).signal.aborted).toBe(true);
    expect(result.current.data).toBe("seed");
  });

  test.each(["answer", "fail"] as const)(
    "a running read is older than another tab's, whatever its %s",
    async (how) => {
      const cache = createPollCache();
      shareTabs(cache, "robin");
      const { read, at } = server();
      const { result } = poll({ read, cache, ...once });
      new Channel("pergola.poll.robin").postMessage({
        key: "a",
        startedAt: performance.timeOrigin + elapsed(),
        data: "peer",
      });
      await deliver();
      expect(at(0).signal.aborted).toBe(true);
      await (how === "answer" ? at(0).answer("old") : at(0).fail(new Error("old offline")));
      expect(result.current).toMatchObject({ data: "peer", error: null });
    },
  );
});

test("a part that appears while another tab reads waits for that answer", async () => {
  const there = createPollCache();
  const here = createPollCache();
  shareTabs(there, "robin");
  shareTabs(here, "robin");
  const theirs = server();
  const mine = server();
  poll({ read: theirs.read, cache: there, ...once });
  await deliver();
  await pass(125);
  const { result } = poll({ read: mine.read, cache: here, ...once });
  expect(result.current).toMatchObject({ data: undefined, loading: true });
  await pass(325);
  expect(mine.reads).toHaveLength(0);
  await theirs.last().answer("shared");
  await deliver();
  expect(result.current).toMatchObject({ data: "shared", loading: false });
  expect(mine.reads).toHaveLength(0);

  // Not for one that began before a write here, and not for ever.
  const next = server();
  const slow = new Channel("pergola.poll.robin");
  const say = (key: string) =>
    slow.postMessage({ key, startedAt: performance.timeOrigin + elapsed(), wait: 60_000 });
  say("b");
  say("c");
  await deliver();
  poll({ read: next.read, cache: here, ...once, key: "c" });
  await pass(19_000);
  expect(next.reads).toHaveLength(0);
  await pass(1100);
  expect(next.reads).toHaveLength(1);
  say("b");
  await deliver();
  await act(async () => void here.invalidate(null));
  const { length } = next.reads;
  poll({ read: next.read, cache: here, ...once, key: "b" });
  expect(next.reads).toHaveLength(length + 1);
});

test("a hundred keys that nobody uses are kept besides all that are on the screen", async () => {
  const cache = createPollCache();
  const count = { reads: 0 };
  const read = async () => {
    count.reads += 1;
    return "data";
  };
  const visit = (key: string) => poll({ key, read, cache, ...once });
  const pages = Array.from({ length: 201 }, (_, index) => visit(`${index}`));
  await pass(0);
  expect(count.reads).toBe(201);
  for (const page of pages.slice(0, 101)) page.unmount();
  await pass(0);
  visit("1");
  visit("100");
  await pass(0);
  expect(count.reads).toBe(201);
  visit("0");
  await pass(0);
  expect(count.reads).toBe(202);
});
