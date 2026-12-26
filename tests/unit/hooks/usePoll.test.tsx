import { afterEach, beforeEach, describe, expect, jest, spyOn, test } from "bun:test";
import { act, render, renderHook } from "@testing-library/react";
import { type ReactNode, StrictMode } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import {
  createPollCache,
  openLayer,
  PergolaProvider,
  type PollOptions,
  usePoll,
} from "../../../index";

/** A server that answers when the test says so. */
function server() {
  const reads: {
    signal: AbortSignal;
    answer: (data: string) => Promise<void>;
    fail: (error: unknown) => Promise<void>;
  }[] = [];
  const read = ({ signal }: { signal: AbortSignal }) =>
    new Promise<string>((resolve, reject) => {
      const settle = (run: () => void) => act(async () => run());
      reads.push({
        signal,
        answer: (data) => settle(() => resolve(data)),
        fail: (error) => settle(() => reject(error)),
      });
    });
  const last = () => {
    const one = reads[reads.length - 1];
    if (!one) throw new Error("nothing was read");
    return one;
  };
  return { reads, read, last };
}

const START = 1_000_000_000;
let hidden = false;
const pass = (milliseconds: number) => act(async () => void jest.advanceTimersByTime(milliseconds));
const setHidden = (value: boolean) =>
  act(async () => {
    hidden = value;
    document.dispatchEvent(new Event("visibilitychange"));
  });

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(START);
  hidden = false;
  Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
});
afterEach(() => {
  jest.useRealTimers();
  Reflect.deleteProperty(document, "hidden");
});

test("an answer that says the same keeps the same objects, and only the time moves on", async () => {
  let answer = { rows: [{ id: "a" }, { id: "b" }] };
  const read = async () => structuredClone(answer);
  const { result } = renderHook(() => usePoll({ key: "a", read, every: 1000 }), { wrapper });
  await pass(0);
  const first = result.current;
  await pass(1000);
  expect(result.current.data).toBe(first.data as never);
  expect(result.current.updatedAt).toBeGreaterThan(first.updatedAt ?? 0);
  answer = { rows: [{ id: "a" }, { id: "c" }] };
  await pass(1000);
  expect(result.current.data).toEqual(answer);
  expect(result.current.data?.rows[0]).toBe(first.data?.rows[0] as never);
});

test("a dialog that opens draws a poll again only when the poll waits for it", async () => {
  const draws = { waits: 0, goesOn: 0 };
  const read = async () => "data";
  function Part({ waits }: { waits: boolean }) {
    usePoll({ key: "a", read, every: null, pauseWhenLayerOpen: waits });
    draws[waits ? "waits" : "goesOn"] += 1;
    return null;
  }
  render(
    <>
      <Part waits />
      <Part waits={false} />
    </>,
    { wrapper },
  );
  await pass(0);
  const before = { ...draws };
  let close = () => {};
  await act(async () => {
    close = openLayer();
  });
  expect(draws).toEqual({ waits: before.waits + 1, goesOn: before.goesOn });
  await act(async () => close());
});

const wrapper = ({ children }: { children: ReactNode }) => (
  <PergolaProvider now={() => Date.now()}>{children}</PergolaProvider>
);
const poll = (options: Partial<PollOptions<string>> & Pick<PollOptions<string>, "read">) =>
  renderHook(
    (more: Partial<PollOptions<string>>) =>
      usePoll<string>({ key: "a", every: 15_000, ...options, ...more }),
    { wrapper, initialProps: {} },
  );

describe("reading again and again", () => {
  test("loads, then refreshes over what is there", async () => {
    const { reads, read, last } = server();
    const { result } = poll({ read });
    expect(result.current).toMatchObject({ data: undefined, loading: true, refreshing: false });
    expect(result.current).toMatchObject({ error: null, updatedAt: null, checkedAt: null });
    await pass(2000);
    await last().answer("one");
    expect(result.current).toMatchObject({ data: "one", loading: false, refreshing: false });
    expect(result.current).toMatchObject({ updatedAt: START + 2000, checkedAt: START + 2000 });
    await pass(14_999);
    expect(reads).toHaveLength(1);
    await pass(1);
    expect(reads).toHaveLength(2);
    expect(result.current).toMatchObject({ data: "one", loading: false, refreshing: true });
  });

  test("the wait starts when a read ends, and reads never overlap", async () => {
    const { reads, read, last } = server();
    poll({ read, every: 1000 });
    await pass(10_000);
    expect(reads).toHaveLength(1);
    await last().answer("one");
    await pass(999);
    expect(reads).toHaveLength(1);
    await pass(1);
    expect(reads).toHaveLength(2);
  });

  test("null reads once, and a function decides from the data", async () => {
    const once = server();
    poll({ read: once.read, every: null });
    await once.last().answer("one");
    await pass(3_600_000);
    expect(once.reads).toHaveLength(1);

    const job = server();
    poll({ read: job.read, every: (data) => (data === "done" ? null : 1000) });
    await job.last().answer("running");
    await pass(1000);
    expect(job.reads).toHaveLength(2);
    await job.last().answer("done");
    await pass(3_600_000);
    expect(job.reads).toHaveLength(2);
  });

  test("a new interval counts from the last read", async () => {
    const { reads, read, last } = server();
    const { rerender } = poll({ read });
    await last().answer("one");
    await pass(5000);
    rerender({ every: 6000 });
    await pass(1000);
    expect(reads).toHaveLength(2);
  });

  test("drawing the page again every second does not put a read off", async () => {
    const { reads, read, last } = server();
    const { rerender } = poll({ read });
    await last().answer("one");
    for (let second = 0; second < 15; second += 1) {
      rerender({});
      await pass(1000);
    }
    expect(reads).toHaveLength(2);
  });

  test("strict mode reads once", async () => {
    const { reads, read, last } = server();
    const { result } = renderHook(() => usePoll({ key: "a", read, every: null }), {
      wrapper: StrictMode,
    });
    await act(async () => {});
    expect(reads).toHaveLength(1);
    expect(last().signal.aborted).toBe(false);
    await last().answer("one");
    expect(result.current.data).toBe("one");
  });
});

describe("failures", () => {
  test("keep the data and its time, and the next read clears them", async () => {
    const { read, last } = server();
    const { result } = poll({ read });
    await last().answer("one");
    await pass(15_000);
    const problem = Object.assign(new Error("Bad gateway"), { status: 502 });
    await last().fail(problem);
    expect(result.current).toMatchObject({ data: "one", updatedAt: START, refreshing: false });
    expect(result.current.checkedAt).toBe(START + 15_000);
    expect(result.current.error).toBe(problem);
    await pass(15_000);
    expect(result.current.error).toBe(problem);
    await last().answer("two");
    expect(result.current).toMatchObject({ data: "two", error: null, updatedAt: START + 30_000 });
  });

  test("with nothing loaded, trying again is loading, and the error stays until it works", async () => {
    const { read, last } = server();
    const { result } = poll({ read });
    await last().fail("just text");
    expect(result.current).toMatchObject({ loading: false, data: undefined, updatedAt: null });
    expect(result.current.error).toEqual(new Error("just text"));
    await pass(15_000);
    expect(result.current).toMatchObject({ loading: true, refreshing: false });
    expect(result.current.error?.message).toBe("just text");
  });

  test("a function that throws at once is a failure, and is not hammered", async () => {
    let tries = 0;
    const read = () => {
      tries += 1;
      throw new Error("no");
    };
    const { result } = poll({ read, every: 0 });
    await act(async () => {});
    expect(result.current.error?.message).toBe("no");
    await pass(999);
    expect(tries).toBe(1);
    await pass(1);
    expect(tries).toBe(2);
  });

  test("a read that takes too long is aborted, and its late answer is ignored", async () => {
    const { reads, read, last } = server();
    const { result } = poll({ read, timeout: 5000 });
    await pass(4999);
    expect(last().signal.aborted).toBe(false);
    await pass(1);
    expect(last().signal.aborted).toBe(true);
    expect(result.current.error).toMatchObject({
      name: "TimeoutError",
      message: "No answer after 5 s",
    });
    await reads[0]?.answer("late");
    expect(result.current.data).toBeUndefined();
    await pass(15_000);
    expect(reads).toHaveLength(2);
  });

  test("the limit is 20 seconds unless given", async () => {
    const { read, last } = server();
    poll({ read });
    await pass(19_999);
    expect(last().signal.aborted).toBe(false);
    await pass(1);
    expect(last().signal.aborted).toBe(true);
  });
});

describe("reload and invalidate", () => {
  test("reload reads now, resolves with the new data, and starts the wait over", async () => {
    const { reads, read, last } = server();
    const { result } = poll({ read });
    await last().answer("one");
    await pass(10_000);
    let done = false;
    act(() => void result.current.reload().then(() => (done = true)));
    expect(reads).toHaveLength(2);
    expect(done).toBe(false);
    await last().answer("two");
    expect(done).toBe(true);
    expect(result.current.data).toBe("two");
    await pass(14_999);
    expect(reads).toHaveLength(2);
  });

  test("reloads during a read share one more read after it", async () => {
    const { reads, read, last } = server();
    const { result } = poll({ read });
    const ended: string[] = [];
    act(() => {
      void result.current.reload().then(() => ended.push("a"));
      void result.current.reload().then(() => ended.push("b"));
    });
    expect(reads).toHaveLength(1);
    await last().answer("one");
    expect(reads).toHaveLength(2);
    expect(result.current).toMatchObject({ data: "one", refreshing: true });
    expect(ended).toEqual([]);
    await last().answer("two");
    expect(ended).toEqual(["a", "b"]);
    expect(reads).toHaveLength(2);
  });

  test("reload rejects when its read fails, and may be ignored", async () => {
    const { read, last } = server();
    const { result } = poll({ read });
    await last().answer("one");
    let reason: unknown;
    act(() => {
      result.current.reload().catch((error: unknown) => {
        reason = error;
      });
      void result.current.reload();
    });
    await last().fail(new Error("no"));
    expect(reason).toEqual(new Error("no"));
    await last().answer("two");
  });

  test("invalidate drops a read that began before the write", async () => {
    const { reads, read, last } = server();
    const { result } = poll({ read });
    await last().answer("before");
    await pass(15_000);
    let done = false;
    act(() => {
      void result.current.reload().then(() => (done = true));
      result.current.invalidate();
    });
    expect(reads).toHaveLength(3);
    expect(reads[1]?.signal.aborted).toBe(true);
    await reads[1]?.answer("old");
    expect(result.current.data).toBe("before");
    expect(done).toBe(false);
    await reads[2]?.answer("after");
    expect(result.current.data).toBe("after");
    expect(done).toBe(true);
  });
});

describe("pausing", () => {
  test("a hidden tab stops, and reads at once on return", async () => {
    const { reads, read, last } = server();
    poll({ read });
    await last().answer("one");
    await setHidden(true);
    await pass(3_600_000);
    expect(reads).toHaveLength(1);
    await setHidden(false);
    expect(reads).toHaveLength(2);
    await last().answer("two");
    // Somebody who goes through the tabs does not start a read each time.
    for (let turn = 0; turn < 3; turn += 1) {
      await setHidden(true);
      await setHidden(false);
    }
    expect(reads).toHaveLength(2);
    await pass(10_000);
    await setHidden(true);
    await setHidden(false);
    expect(reads).toHaveLength(3);
  });

  test("a read from before the tab was hidden is replaced on return", async () => {
    const { reads, read, last } = server();
    const { result } = poll({ read });
    await last().answer("one");
    await pass(15_000);
    await setHidden(true);
    await pass(10_000);
    await setHidden(false);
    expect(reads).toHaveLength(3);
    expect(reads[1]?.signal.aborted).toBe(true);
    await reads[2]?.answer("new");
    await reads[1]?.answer("old");
    expect(result.current.data).toBe("new");
  });

  test("a page opened in a hidden tab still loads", async () => {
    hidden = true;
    const { reads, read, last } = server();
    const { result } = poll({ read });
    await last().answer("one");
    expect(result.current.data).toBe("one");
    await pass(60_000);
    expect(reads).toHaveLength(1);
  });

  test("a return does not wake what reads once, or what is finished", async () => {
    const once = server();
    poll({ read: once.read, every: null });
    await once.last().answer("one");
    const finished = server();
    poll({ read: finished.read, every: () => null });
    await finished.last().answer("one");
    await setHidden(true);
    await setHidden(false);
    expect([once.reads.length, finished.reads.length]).toEqual([1, 1]);
  });

  test("a hidden tab goes on reading when asked to", async () => {
    const { reads, read, last } = server();
    poll({ read, pauseWhenHidden: false });
    await last().answer("one");
    await setHidden(true);
    await pass(15_000);
    expect(reads).toHaveLength(2);
    await last().answer("two");
    await setHidden(false);
    expect(reads).toHaveLength(2);
  });

  test("waits for an open dialog only when asked to, and catches up after", async () => {
    const waits = server();
    const goes = server();
    poll({ read: waits.read, pauseWhenLayerOpen: true });
    poll({ read: goes.read });
    await waits.last().answer("one");
    await goes.last().answer("one");
    let close = () => {};
    act(() => {
      close = openLayer();
    });
    await pass(20_000);
    expect([waits.reads.length, goes.reads.length]).toEqual([1, 2]);
    await act(async () => close());
    expect(waits.reads).toHaveLength(2);
  });

  test("a poll that starts to wait for dialogs, or stops, does so at once", async () => {
    const { read, last, reads } = server();
    const { result, rerender } = poll({ read });
    await last().answer("one");
    const before = result.current;
    let close = () => {};
    act(() => {
      close = openLayer();
    });
    try {
      expect(result.current === before).toBe(true);
      rerender({ pauseWhenLayerOpen: true });
      await pass(15_000);
      expect(reads).toHaveLength(1);
      rerender({ pauseWhenLayerOpen: false });
      expect(reads).toHaveLength(2);
    } finally {
      act(() => close());
    }
  });

  test("a write from inside a dialog still reads again", async () => {
    const { reads, read, last } = server();
    const { result } = poll({ read, pauseWhenLayerOpen: true });
    await last().answer("one");
    let close = () => {};
    act(() => {
      close = openLayer();
    });
    act(() => void result.current.invalidate());
    expect(reads).toHaveLength(2);
    act(() => close());
  });

  test("null keeps what is on screen, drops the running read, and goes on where it was", async () => {
    const { reads, read, last } = server();
    const { result, rerender } = poll({ read });
    await last().answer("one");
    await pass(15_000);
    rerender({ read: null });
    expect(last().signal.aborted).toBe(true);
    expect(result.current).toMatchObject({ data: "one", refreshing: false });
    await last().answer("two");
    await pass(60_000);
    await result.current.reload();
    expect(result.current.data).toBe("one");
    expect(reads).toHaveLength(2);
    rerender({ read });
    expect(reads).toHaveLength(3);
  });

  test("null from the start is not loading", () => {
    expect(poll({ read: null }).result.current).toMatchObject({ loading: false, data: undefined });
  });

  test("focus reads again only when asked to, and never twice", async () => {
    const quiet = server();
    const eager = server();
    poll({ read: quiet.read });
    poll({ read: eager.read, onFocus: true, every: null });
    await quiet.last().answer("one");
    await eager.last().answer("one");
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
      window.dispatchEvent(new Event("focus"));
    });
    expect([quiet.reads.length, eager.reads.length]).toEqual([1, 2]);
  });
});

describe("changing the key", () => {
  test("keeps the old data until the new arrives", async () => {
    const { reads, read, last } = server();
    const { result, rerender } = poll({ read });
    await last().answer("a's");
    await pass(1000);
    rerender({ key: "b" });
    expect(reads).toHaveLength(2);
    expect(result.current).toMatchObject({ data: "a's", loading: false, refreshing: true });
    expect(result.current.updatedAt).toBe(START);
    await last().answer("b's");
    expect(result.current).toMatchObject({ data: "b's", updatedAt: START + 1000 });
  });

  test("an answer for the old key never shows under the new one", async () => {
    const { reads, read } = server();
    const { result, rerender } = poll({ read });
    rerender({ key: "b" });
    await act(async () => {});
    expect(reads[0]?.signal.aborted).toBe(true);
    await reads[1]?.answer("b's");
    await reads[0]?.answer("a's");
    expect(result.current.data).toBe("b's");
  });

  test("an old error leaves with its key", async () => {
    const { read, last } = server();
    const { result, rerender } = poll({ read });
    await last().answer("a's");
    await pass(15_000);
    await last().fail(new Error("no"));
    rerender({ key: "b" });
    expect(result.current).toMatchObject({ data: "a's", error: null });
  });
});

describe("data that is already here", () => {
  test("a read that takes only the signal keeps its inferred result type", async () => {
    const { result } = renderHook(() =>
      usePoll({ key: "n", every: null, read: async ({ signal }) => (signal.aborted ? 0 : 1) }),
    );
    await pass(0);
    const count: number | undefined = result.current.data;
    expect(count).toBe(1);
  });

  test("a confirmed answer keeps its rows, advances the stamp and clears a failure", async () => {
    const initial = { data: [{ id: "a" }], at: START };
    const failure = new Error("offline");
    let failing = true;
    const { result } = renderHook(
      () =>
        usePoll<{ id: string }[]>({
          key: "items",
          initial,
          every: 15_000,
          read: async ({ previous }) => {
            if (failing) throw failure;
            return previous ?? [];
          },
        }),
      { wrapper },
    );
    await pass(15_000);
    expect(result.current.error).toBe(failure);
    expect(result.current.updatedAt).toBe(START);
    failing = false;
    await pass(15_000);
    expect(result.current.data).toBe(initial.data);
    expect(result.current.updatedAt).toBe(START + 30_000);
    expect(result.current.checkedAt).toBe(START + 30_000);
    expect(result.current.error).toBeNull();
  });

  test("only the current key supplies a previous answer, including on a read ahead", async () => {
    const cache = createPollCache();
    const seen: (string | undefined)[] = [];
    const read: NonNullable<PollOptions<string>["read"]> = async ({ previous }) => {
      seen.push(previous);
      return previous ?? "first";
    };
    const { rerender, unmount } = poll({
      read,
      cache,
      every: null,
      initial: { data: "A", at: START },
    });
    rerender({ key: "b" });
    await pass(0);
    rerender({ key: "a" });
    await act(async () => void cache.invalidate("a"));
    expect(seen).toEqual([undefined, "A"]);
    unmount();
    await pass(15_000);
    cache.prefetch("a", read);
    await pass(0);
    cache.clear();
    cache.prefetch("a", read);
    await pass(0);
    expect(seen).toEqual([undefined, "A", "A", undefined]);
  });

  test("shows on the server and the first draw, and is read again when it is old", async () => {
    const { reads, read, last } = server();
    const initial = { data: "from the page", at: START - 5000 };
    function Page() {
      const { data, loading } = usePoll({ key: "a", read, every: 15_000, initial });
      return <p>{loading ? "Loading" : data}</p>;
    }
    const wait = spyOn(globalThis, "setTimeout");
    const box = document.createElement("div");
    box.innerHTML = renderToString(<Page />);
    expect(wait).not.toHaveBeenCalled();
    wait.mockRestore();
    expect(box.textContent).toBe("from the page");
    expect(reads).toHaveLength(0);
    const mismatches: unknown[] = [];
    const root = await act(async () =>
      hydrateRoot(box, <Page />, { onRecoverableError: (error) => mismatches.push(error) }),
    );
    expect(mismatches).toEqual([]);
    expect(reads).toHaveLength(0);
    await pass(10_000);
    expect(reads).toHaveLength(1);
    await last().answer("new");
    expect(box.textContent).toBe("new");
    act(() => root.unmount());
  });

  test("without an interval it is not read again", async () => {
    const { reads, read } = server();
    const { result } = poll({ read, every: null, initial: { data: "here", at: START - 60_000 } });
    await pass(60_000);
    expect(reads).toHaveLength(0);
    expect(result.current).toMatchObject({ data: "here", updatedAt: START - 60_000 });
  });

  test("belongs to the key it came with", async () => {
    const { read, last } = server();
    const initial = { data: "a's", at: START };
    const { result, rerender } = poll({ read, initial });
    rerender({ key: "b", initial: { ...initial } });
    expect(result.current).toMatchObject({ data: "a's", refreshing: true });
    await last().answer("b's");
    expect(result.current.data).toBe("b's");
  });

  test("a time ahead of this clock does not hold back newer data", async () => {
    const { read, last } = server();
    const { result } = poll({ read, initial: { data: "old", at: START + 3_600_000 } });
    await pass(15_000);
    await last().answer("new");
    expect(result.current).toMatchObject({ data: "new", updatedAt: START + 15_000 });
  });
});

describe("leaving", () => {
  test("aborts, settles who was waiting, and sets nothing", async () => {
    const errors = spyOn(console, "error").mockImplementation(() => {});
    try {
      const { reads, read, last } = server();
      const { result, unmount } = poll({ read });
      let done = false;
      act(() => void result.current.reload().then(() => (done = true)));
      const { reload } = result.current;
      unmount();
      await act(async () => {});
      expect(last().signal.aborted).toBe(true);
      expect(done).toBe(true);
      await last().answer("late");
      await reload();
      await pass(3_600_000);
      expect(reads).toHaveLength(1);
      expect(result.current.data).toBeUndefined();
      expect(errors).not.toHaveBeenCalled();
    } finally {
      errors.mockRestore();
    }
  });
});

describe("a shared cache", () => {
  test("two parts share one read at a time, at the shorter interval", async () => {
    const { reads, read, last } = server();
    const cache = createPollCache();
    const slow = poll({ read, cache, every: 30_000 });
    const quick = poll({ read, cache, every: 10_000 });
    expect(reads).toHaveLength(1);
    await last().answer("one");
    expect([slow.result.current.data, quick.result.current.data]).toEqual(["one", "one"]);
    await pass(10_000);
    expect(reads).toHaveLength(2);
    quick.unmount();
    await act(async () => {});
    expect(last().signal.aborted).toBe(false);
    await last().answer("two");
    expect(slow.result.current.data).toBe("two");
    await pass(29_999);
    expect(reads).toHaveLength(2);
    await pass(1);
    expect(reads).toHaveLength(3);
  });

  test("Back shows the last data at once, and reads only when it is due", async () => {
    const { reads, read, last } = server();
    const cache = createPollCache();
    const first = poll({ read, cache });
    await last().answer("one");
    first.unmount();
    await pass(9000);
    const second = poll({ read, cache });
    expect(second.result.current).toMatchObject({ data: "one", updatedAt: START, loading: false });
    expect(reads).toHaveLength(1);
    await pass(6000);
    expect(reads).toHaveLength(2);
    second.unmount();
    await pass(60_000);
    const third = poll({ read, cache });
    expect(third.result.current).toMatchObject({ data: "one", refreshing: true });
    expect(reads).toHaveLength(3);
  });

  test("without an interval, Back reads again after ten seconds", async () => {
    const { reads, read, last } = server();
    const cache = createPollCache();
    const visit = () => poll({ read, cache, every: null });
    const first = visit();
    await last().answer("one");
    first.unmount();
    await pass(9000);
    visit().unmount();
    expect(reads).toHaveLength(1);
    await pass(1000);
    visit();
    expect(reads).toHaveLength(2);
  });

  test("Back to a key shows that key's data, not the last one on screen", async () => {
    const { read, last } = server();
    const { result, rerender } = poll({ read, cache: createPollCache() });
    await last().answer("a's");
    rerender({ key: "b" });
    await last().answer("b's");
    rerender({ key: "a" });
    expect(result.current).toMatchObject({ data: "a's", refreshing: false });
  });

  test("a write reads what is on screen, and marks the rest for later", async () => {
    const { reads, read, last } = server();
    const cache = createPollCache();
    const gone = poll({ read, cache, key: "gone" });
    await last().answer("gone");
    gone.unmount();
    poll({ read, cache, key: "here" });
    await last().answer("here");
    act(() => void cache.invalidate(null));
    expect(reads).toHaveLength(3);
    await last().answer("here again");
    poll({ read, cache, key: "gone" });
    expect(reads).toHaveLength(4);
    act(() => void cache.invalidate("unknown"));
    expect(reads).toHaveLength(4);
  });

  test("a read that was wanted and never ended is made up for", async () => {
    const { reads, read, last } = server();
    const cache = createPollCache();
    const first = poll({ read, cache });
    await last().answer("one");
    act(() => void cache.invalidate("a"));
    first.unmount();
    await act(async () => {});
    expect(last().signal.aborted).toBe(true);
    poll({ read, cache });
    expect(reads).toHaveLength(3);
  });

  test("a read ahead is used, dated by the page's clock, and not repeated", async () => {
    const { reads, read, last } = server();
    const cache = createPollCache();
    cache.prefetch("a", read);
    cache.prefetch("a", read);
    expect(reads).toHaveLength(1);
    await last().answer("ahead");
    await pass(3000);
    cache.prefetch("a", read);
    const { result } = poll({ read, cache, every: null });
    expect(reads).toHaveLength(1);
    expect(result.current).toMatchObject({ data: "ahead", loading: false, updatedAt: START });
  });

  test("a read ahead that is still running is shared, and one that failed is forgotten", async () => {
    const { reads, read, last } = server();
    const cache = createPollCache();
    cache.prefetch("a", read);
    const { result } = poll({ read, cache });
    expect(reads).toHaveLength(1);
    expect(result.current.loading).toBe(true);
    await last().answer("shared");
    expect(result.current.data).toBe("shared");

    cache.prefetch("b", read);
    await last().fail(new Error("no"));
    const other = poll({ read, cache, key: "b" });
    expect(other.result.current).toMatchObject({ error: null, loading: true });
    expect(reads).toHaveLength(3);
  });

  test("clear forgets everything, data kept from another key included", async () => {
    const { reads, read, last } = server();
    const cache = createPollCache();
    const { result, rerender } = poll({ read, cache });
    await last().answer("a's");
    rerender({ key: "b" });
    expect(result.current.data).toBe("a's");
    act(() => cache.clear());
    expect(result.current).toMatchObject({ data: undefined, loading: true, updatedAt: null });
    expect(reads).toHaveLength(3);
    await last().answer("b's");
    expect(result.current.data).toBe("b's");
  });

  test("an old failure is tried again by the part that comes back", async () => {
    const { reads, read, last } = server();
    const cache = createPollCache();
    const first = poll({ read, cache });
    await last().fail(new Error("no"));
    first.unmount();
    poll({ read, cache });
    expect(reads).toHaveLength(2);
  });

  test("one part replacing another in the same update keeps the read", async () => {
    const { reads, read, last } = server();
    const cache = createPollCache();
    const Part = () => <p>{usePoll({ key: "a", read, every: null, cache }).data}</p>;
    const { container, rerender } = render(<Part key="one" />);
    rerender(<Part key="two" />);
    await act(async () => {});
    expect(reads).toHaveLength(1);
    expect(last().signal.aborted).toBe(false);
    await last().answer("kept");
    expect(container.textContent).toBe("kept");
  });
});
