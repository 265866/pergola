import { afterEach, beforeEach, expect, jest, test } from "bun:test";
import { act } from "@testing-library/react";
import { UpdatedAgo, type UpdatedAgoProps } from "../../../index";
import { NOW, show } from "../../render";

const MINUTE = 60_000;
const ZONE = { locale: "en-US", timeZone: "UTC" };

beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
});

const draw = (props: UpdatedAgoProps) => {
  const { container } = show(<UpdatedAgo {...props} />, ZONE);
  return container.querySelector<HTMLElement>(".pg-updated");
};

test("says how old the data is, and when that was", () => {
  const stamp = draw({ at: NOW - 8000, interval: "every 15 s" });
  expect(stamp?.textContent).toBe("updated 8 s ago · every 15 s");
  expect(stamp?.title).toBe("updated Monday, January 12, 1970 at 1:46:32 PM UTC");
  expect(stamp?.dataset.state).toBe("fresh");
  expect(stamp?.querySelector("time")?.getAttribute("datetime")).toBe("1970-01-12T13:46:32.000Z");
});

test("is never in the future, however far ahead the read is", () => {
  expect(draw({ at: NOW + 5 * MINUTE })?.textContent).toBe("updated just now");
});

test("compact, and another word", () => {
  expect(draw({ at: NOW - 8000, compact: true, interval: "every 15 s" })?.textContent).toBe(
    "8 s ago",
  );
  expect(draw({ at: NOW - 8000, verb: "synced" })?.textContent).toBe("synced 8 s ago");
});

test("a failure says so in words, says why, and still says how old", () => {
  const stamp = draw({ at: NOW - 6 * MINUTE, failed: true, error: "No answer" });
  expect(stamp?.textContent).toBe("refresh failed, updated 6 min ago (No answer)");
  expect(stamp?.title).toStartWith("No answer · updated Monday");
  expect(stamp?.dataset.state).toBe("failed");
});

test("a compact failure is an icon to see and words to hear", () => {
  const stamp = draw({ at: NOW - 6 * MINUTE, failed: true, error: "No answer", compact: true });
  expect(stamp?.querySelector("svg")).not.toBeNull();
  expect(stamp?.querySelector("time")?.textContent).toBe("6 min ago");
  expect(stamp?.textContent).toBe("6 min ago (refresh failed: No answer)");
});

test("nothing loaded", () => {
  expect(draw({ at: null })?.textContent).toBe("Not loaded");
  expect(draw({ at: "garbled" })?.textContent).toBe("Not loaded");
  const failed = draw({ at: null, failed: true, error: "No answer" });
  expect(failed?.textContent).toBe("Not loaded (refresh failed: No answer)");
  expect(failed?.title).toBe("No answer");
});

test("an error without a failure is not shown", () => {
  expect(draw({ at: NOW, error: "Old news" })?.textContent).toBe("updated just now");
});

test("stays hidden until the data is old, and appears on time", () => {
  let now = NOW;
  const { container } = show(<UpdatedAgo at={NOW} hideUntil={90_000} />, { now: () => now });
  const pass = (seconds: number) =>
    act(() => {
      for (let second = 0; second < seconds; second += 1) {
        now += 1000;
        jest.advanceTimersByTime(1000);
      }
    });
  pass(89);
  expect(container.textContent).toBe("");
  pass(1);
  expect(container.textContent).toBe("updated 1 min ago");
});

test("hiding covers what has not loaded, and never a failure", () => {
  expect(draw({ at: null, hideUntil: 1000 })).toBeNull();
  expect(draw({ at: null, hideUntil: 1000, failed: true })?.textContent).toContain("Not loaded");
  expect(draw({ at: NOW, hideUntil: 1000, failed: true })?.textContent).toContain("just now");
});

test("is not in a live region of its own", () => {
  const stamp = draw({ at: NOW, failed: true, error: "No answer" });
  expect(stamp?.closest("[aria-live], [role=status], [role=alert]")).toBeNull();
  expect(stamp?.querySelector("[aria-live], [role=status], [role=alert]")).toBeNull();
});

test("gets ready to write dates while it waits for the first data, and not with data there", () => {
  const { requestIdleCallback } = window;
  const waiting: IdleRequestCallback[] = [];
  window.requestIdleCallback = (run) => waiting.push(run);
  const { DateTimeFormat } = Intl;
  let made = 0;
  Intl.DateTimeFormat = new Proxy(DateTimeFormat, {
    construct(target, args) {
      made += 1;
      return Reflect.construct(target, args);
    },
  });
  // A form of the date that no other test asks for, because each is kept.
  const settings = { locale: "en-US", timeZone: "Pacific/Chatham" };
  try {
    const view = show(<UpdatedAgo at={null} loading />, settings);
    expect([waiting.length, made]).toEqual([1, 0]);
    act(() => waiting.pop()?.({ didTimeout: false, timeRemaining: () => 10 }));
    expect(made).toBe(1);
    view.rerender(<UpdatedAgo at={NOW - 8000} />);
    expect(view.container.querySelector<HTMLElement>(".pg-updated")?.title).toContain("1970");
    expect([waiting.length, made]).toEqual([0, 1]);
  } finally {
    window.requestIdleCallback = requestIdleCallback;
    Intl.DateTimeFormat = DateTimeFormat;
  }
});
