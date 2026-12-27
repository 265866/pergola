import { afterEach, beforeEach, describe, expect, jest, mock, spyOn, test } from "bun:test";
import { act, renderHook } from "@testing-library/react";
import { copyText, useClipboard } from "../../../index";

/** What a real browser copies is tested in one, in hooks.browser.ts. */
const setClipboard = (value: unknown) =>
  Object.defineProperty(navigator, "clipboard", { value, configurable: true });
const setCommand = (value: unknown) =>
  Object.defineProperty(document, "execCommand", { value, configurable: true });

let writeText: ReturnType<typeof mock>;
beforeEach(() => {
  writeText = mock(async () => {});
  setClipboard({ writeText });
  setCommand(() => false);
});
afterEach(() => {
  setClipboard(undefined);
  Reflect.deleteProperty(document, "execCommand");
});

describe("copyText", () => {
  test("starts writing inside the click, before anything is awaited", () => {
    void copyText("exact  text\n");
    expect(writeText).toHaveBeenCalledWith("exact  text\n");
    void copyText(() => "made");
    expect(writeText).toHaveBeenLastCalledWith("made");
  });

  test("a promise starts the write inside the click too", async () => {
    const written: unknown[] = [];
    const Item = class {
      readonly data: Record<string, Promise<Blob>>;
      constructor(data: Record<string, Promise<Blob>>) {
        this.data = data;
      }
    };
    const kept = globalThis.ClipboardItem;
    Object.assign(globalThis, { ClipboardItem: Item });
    try {
      const write = mock(async ([item]: InstanceType<typeof Item>[]) => {
        written.push(await (await item?.data["text/plain"])?.text());
      });
      setClipboard({ write, writeText });
      const copied = copyText(async () => "later");
      expect(write).toHaveBeenCalledTimes(1);
      expect(await copied).toBe(true);
      expect(written).toEqual(["later"]);
    } finally {
      Object.assign(globalThis, { ClipboardItem: kept });
    }
  });

  test("a refusal everywhere is false, and so is a source that fails", async () => {
    setClipboard({ writeText: () => Promise.reject(new Error("blocked")) });
    expect(await copyText("x")).toBe(false);
    setClipboard({ writeText });
    expect(await copyText(() => Promise.reject(new Error("no")))).toBe(false);
    expect(
      await copyText(() => {
        throw new Error("no");
      }),
    ).toBe(false);
    expect(writeText).not.toHaveBeenCalled();
  });

  test("does not believe a command that says yes without a copy event", async () => {
    setClipboard(undefined);
    setCommand(() => true);
    expect(await copyText("x")).toBe(false);
    expect(document.body.childElementCount).toBe(0);
  });
});

describe("useClipboard", () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  test("says copied for two seconds, from the last copy", async () => {
    const { result } = renderHook(() => useClipboard());
    expect(result.current.state).toBe("idle");
    await act(async () => expect(await result.current.copy("a")).toBe(true));
    expect(result.current.state).toBe("copied");
    act(() => jest.advanceTimersByTime(1500));
    await act(async () => void (await result.current.copy("b")));
    act(() => jest.advanceTimersByTime(1500));
    expect(result.current.state).toBe("copied");
    act(() => jest.advanceTimersByTime(500));
    expect(result.current.state).toBe("idle");
  });

  test("a second copy passes through idle, so it is announced again", async () => {
    const seen: string[] = [];
    const { result } = renderHook(() => {
      const clipboard = useClipboard();
      seen.push(clipboard.state);
      return clipboard;
    });
    await act(async () => void (await result.current.copy("a")));
    let second: Promise<boolean> | undefined;
    act(() => {
      second = result.current.copy("a");
    });
    await act(async () => void (await second));
    expect(seen.filter((state, index) => state !== seen[index - 1])).toEqual([
      "idle",
      "copied",
      "idle",
      "copied",
    ]);
  });

  test("a failure says so, and reset clears it", async () => {
    setClipboard(undefined);
    const { result } = renderHook(() => useClipboard());
    await act(async () => expect(await result.current.copy("a")).toBe(false));
    expect(result.current.state).toBe("failed");
    act(() => result.current.reset());
    expect(result.current.state).toBe("idle");
  });

  test("a slow copy that a newer one overtook does not show its result", async () => {
    const answers: ((worked: boolean) => void)[] = [];
    setClipboard({
      writeText: () =>
        new Promise<void>((resolve, reject) => {
          answers.push((worked) => (worked ? resolve() : reject(new Error("blocked"))));
        }),
    });
    const { result } = renderHook(() => useClipboard());
    let slow: Promise<boolean> | undefined;
    let quick: Promise<boolean> | undefined;
    act(() => {
      slow = result.current.copy("slow");
      quick = result.current.copy("quick");
    });
    await act(async () => {
      answers[1]?.(true);
      await quick;
    });
    await act(async () => {
      answers[0]?.(false);
      await slow;
    });
    expect(result.current.state).toBe("copied");
  });

  test.each(["goes", "offers something else", "is reset"])(
    "writes nothing once its text comes too late, because it %s",
    async (what) => {
      let come = (_: string) => {};
      const source = () =>
        new Promise<string>((resolve) => {
          come = resolve;
        });
      const { result, rerender, unmount } = renderHook(({ offered }) => useClipboard(offered), {
        initialProps: { offered: "one" },
      });
      let copied: Promise<boolean> | undefined;
      act(() => {
        copied = result.current.copy(source);
      });
      if (what === "goes") unmount();
      if (what === "offers something else") rerender({ offered: "two" });
      if (what === "is reset") act(() => result.current.reset());
      come("late");
      expect(await copied).toBe(false);
      expect(writeText).not.toHaveBeenCalled();
    },
  );

  test("sets nothing after it unmounts, and still answers", async () => {
    const { result, unmount } = renderHook(() => useClipboard());
    const wait = spyOn(globalThis, "setTimeout");
    try {
      const copied = result.current.copy("a");
      unmount();
      expect(await copied).toBe(true);
      expect(wait.mock.calls.filter(([, delay]) => delay === 2000)).toEqual([]);
    } finally {
      wait.mockRestore();
    }
  });
});

test("the hook too forgets a result when another text is offered, for good", async () => {
  const { result, rerender } = renderHook(({ offered }) => useClipboard(offered), {
    initialProps: { offered: "a" },
  });
  await act(async () => void (await result.current.copy("a")));
  expect(result.current.state).toBe("copied");
  rerender({ offered: "b" });
  expect(result.current.state).toBe("idle");
  rerender({ offered: "a" });
  expect(result.current.state).toBe("idle");
});

test("a copy outside React is the newest one too", async () => {
  const { result } = renderHook(() => useClipboard());
  let come: (text: string) => void = () => {};
  let first: Promise<boolean> | undefined;
  act(() => {
    first = result.current.copy(
      () =>
        new Promise((resolve) => {
          come = resolve;
        }),
    );
  });
  expect(await copyText("second")).toBe(true);
  await act(async () => {
    come("first");
    expect(await first).toBe(false);
  });
  expect(writeText.mock.calls).toEqual([["second"]]);
  expect(result.current.state).toBe("idle");
});

describe("a write that ends after a newer one", () => {
  /** A clipboard that holds a text once its write ends, whichever began first, as browsers may. */
  function slowClipboard() {
    const writes: { text: string; end: (worked?: boolean) => Promise<void> }[] = [];
    const held = { text: "" };
    setClipboard({
      writeText: (text: string) =>
        new Promise<void>((resolve, reject) => {
          const end = async (worked = true) => {
            if (worked) held.text = text;
            await act(async () => (worked ? resolve() : reject(new Error("blocked"))));
          };
          writes.push({ text, end });
        }),
    });
    return { writes, held };
  }

  test("does not stay: the newest text is written once more", async () => {
    const { writes, held } = slowClipboard();
    const { result } = renderHook(() => useClipboard());
    let copies: Promise<boolean>[] = [];
    act(() => {
      copies = ["older", "newer"].map((text) => result.current.copy(text));
    });
    await writes[1]?.end();
    expect(result.current.state).toBe("copied");
    await writes[0]?.end();
    expect(writes.map(({ text }) => text)).toEqual(["older", "newer", "newer"]);
    await writes[2]?.end();
    expect(held.text).toBe("newer");
    expect(await Promise.all(copies)).toEqual([false, true]);
    expect(result.current.state).toBe("copied");
  });

  test("nothing is written again when the order was right, or the older one failed", async () => {
    const { writes, held } = slowClipboard();
    const right = [copyText("older"), copyText("newer")];
    await writes[0]?.end();
    await writes[1]?.end();
    expect(await Promise.all(right)).toEqual([false, true]);
    const failed = [copyText("older"), copyText("newest")];
    await writes[3]?.end();
    await writes[2]?.end(false);
    expect(await Promise.all(failed)).toEqual([false, true]);
    expect(writes).toHaveLength(4);
    expect(held.text).toBe("newest");
  });

  test("a copy that began meanwhile is not replaced either", async () => {
    const { writes, held } = slowClipboard();
    const copies = ["one", "two"].map((text) => copyText(text));
    await writes[1]?.end();
    await writes[0]?.end();
    copies.push(copyText("three"));
    await writes[3]?.end();
    // The second writing of "two" ends last of all.
    await writes[2]?.end();
    await writes[4]?.end();
    expect(await Promise.all(copies)).toEqual([false, true, true]);
    expect(held.text).toBe("three");
  });

  test("says copied no longer when the newest text cannot be written again", async () => {
    const { writes } = slowClipboard();
    const { result } = renderHook(() => useClipboard());
    act(() => {
      void result.current.copy("older");
      void result.current.copy("newer");
    });
    await writes[1]?.end();
    await writes[0]?.end();
    await writes[2]?.end(false);
    expect(result.current.state).toBe("idle");
  });
});
