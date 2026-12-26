import { describe, expect, jest, test } from "bun:test";
import { act, render, renderHook, screen } from "@testing-library/react";
import {
  isLayerOpen,
  openLayer,
  PergolaProvider,
  useIsLayerOpen,
  useLabels,
  useLayer,
  useNow,
  useText,
} from "../../../index";
import { DEFAULT_LABELS } from "../../../src/provider/labels";

describe("words", () => {
  test("an app replaces some, and undefined keeps the default", () => {
    const { result } = renderHook(useLabels, {
      wrapper: ({ children }) => (
        <PergolaProvider labels={{ retry: "Try again", stale: undefined }}>
          {children}
        </PergolaProvider>
      ),
    });
    expect(result.current.retry).toBe("Try again");
    expect(result.current.stale).toBe("Stale");
  });

  test("work without a provider", () => {
    expect(renderHook(useLabels).result.current).toBe(DEFAULT_LABELS);
  });
});

describe("text", () => {
  const { result } = renderHook(useText, {
    wrapper: ({ children }) => (
      <PergolaProvider formatText={(text) => text.toUpperCase()}>{children}</PergolaProvider>
    ),
  });
  const apply = result.current;

  test("changes strings, also in arrays, and leaves elements alone", () => {
    const element = <b>keep</b>;
    expect(apply("a")).toBe("A");
    expect(apply(undefined)).toBeUndefined();
    expect(apply(["a", element, 3])).toEqual(["A", element, 3]);
    expect(apply(element)).toBe(element);
  });
});

describe("the clock", () => {
  test("sleeps in a hidden tab, also one that opened hidden, and is right at once when it is seen", () => {
    jest.useFakeTimers();
    let hidden = true;
    let now = 0;
    const read = () => now;
    const change = (value: boolean) => {
      hidden = value;
      act(() => {
        document.dispatchEvent(new Event("visibilitychange"));
      });
    };
    Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
    try {
      const view = renderHook((every: number) => useNow(every), {
        wrapper: ({ children }) => <PergolaProvider now={read}>{children}</PergolaProvider>,
        initialProps: 30_000,
      });
      expect(jest.getTimerCount()).toBe(0);
      now = 60_000;
      change(false);
      expect(view.result.current).toBe(60_000);
      expect(jest.getTimerCount()).toBe(1);
      change(true);
      expect(jest.getTimerCount()).toBe(0);
      now += 3_600_000;
      change(false);
      expect(view.result.current).toBe(now);
      view.rerender(1000);
      now += 1000;
      act(() => {
        jest.advanceTimersByTime(1000);
      });
      expect(view.result.current).toBe(now);
      view.unmount();
      change(false);
      expect(jest.getTimerCount()).toBe(0);
    } finally {
      Reflect.deleteProperty(document, "hidden");
      jest.useRealTimers();
    }
  });

  test("ticks once for everyone, from the app's own time, and stops when nobody looks", () => {
    jest.useFakeTimers();
    try {
      let now = 60_000;
      const renders = { second: 0, minute: 0 };
      function Second() {
        renders.second += 1;
        return <p>{useNow()}</p>;
      }
      function Minute() {
        renders.minute += 1;
        return <i>{useNow(60_000)}</i>;
      }
      const view = render(
        <PergolaProvider now={() => now}>
          <Second />
          <Minute />
        </PergolaProvider>,
      );
      const before = { ...renders };
      now += 1000;
      act(() => {
        jest.advanceTimersByTime(1000);
      });
      expect(view.container.textContent).toBe("6100060000");
      expect(renders.second).toBeGreaterThan(before.second);
      expect(renders.minute).toBe(before.minute);
      now += 59_500;
      act(() => {
        jest.advanceTimersByTime(1000);
      });
      expect(view.container.textContent).toBe("120500120500");
      view.unmount();
      expect(jest.getTimerCount()).toBe(0);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe("open layers", () => {
  test("the newest is on top, and closing one leaves the other", () => {
    const first = renderHook(({ open }) => useLayer(open), { initialProps: { open: true } });
    const second = renderHook(() => useLayer(true));
    expect(first.result.current.isTop()).toBe(false);
    expect(second.result.current.isTop()).toBe(true);
    second.unmount();
    expect(first.result.current.isTop()).toBe(true);
    first.rerender({ open: false });
    expect(isLayerOpen()).toBe(false);
  });

  test("a component hears about them", () => {
    function Shown() {
      return <p>{useIsLayerOpen() ? "open" : "closed"}</p>;
    }
    render(<Shown />);
    let close = () => {};
    act(() => {
      close = openLayer();
    });
    expect(screen.getByText("open")).toBeTruthy();
    act(() => {
      close();
      close();
    });
    expect(screen.getByText("closed")).toBeTruthy();
  });
});
