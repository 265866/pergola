import { afterEach, beforeEach, expect, jest, test } from "bun:test";
import { act, screen } from "@testing-library/react";
import { Countdown, type CountdownProps } from "../../../index";
import { NOW, show } from "../../render";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
});

const draw = (props: Partial<CountdownProps>) => {
  const { unmount } = show(<Countdown label="Hold ends" to={NOW} {...props} />);
  const timer = screen.getByRole("timer", { name: "Hold ends" });
  const result: Record<string, string | undefined> = { text: timer.textContent, ...timer.dataset };
  unmount();
  return result;
};

test.each([
  [125_000, "2:05"],
  [59_000, "0:59"],
  [400, "0:01"],
  [10 * MINUTE, "10:00"],
  [HOUR - 1000, "59:59"],
  [HOUR, "1h"],
  [178 * MINUTE, "2h 58m"],
  [66 * HOUR, "2d 18h"],
])("with %p ms left it reads %p", (left, text) => {
  expect(draw({ to: NOW + left }).text).toBe(text);
});

test("either form can be fixed", () => {
  expect(draw({ to: NOW + HOUR + 125_000, style: "clock" }).text).toBe("1:02:05");
  expect(draw({ to: NOW + 125_000, style: "words" }).text).toBe("2m 5s");
});

test("turns amber, then red, exactly at its limits", () => {
  const limits = { warnAt: 2 * MINUTE, dangerAt: MINUTE };
  expect(draw({ to: NOW + 2 * MINUTE + 1, ...limits }).tone).toBe("neutral");
  expect(draw({ to: NOW + 2 * MINUTE, ...limits }).tone).toBe("warning");
  expect(draw({ to: NOW + MINUTE, ...limits }).tone).toBe("danger");
  expect(draw({ to: NOW, ...limits })).toEqual({ text: "Expired", tone: "danger", over: "true" });
});

test("over is not bad news by itself", () => {
  expect(draw({ to: NOW - HOUR, expired: "Open now" })).toEqual({
    text: "Open now",
    tone: "neutral",
    over: "true",
  });
});

test("the app's verdict beats the clock, both ways", () => {
  const status = { tone: "ok", text: "Ready" } as const;
  expect(draw({ to: NOW - HOUR, dangerAt: MINUTE, status })).toEqual({ text: "Ready", tone: "ok" });
  expect(draw({ to: NOW + HOUR, status }).text).toBe("Ready");
});

test("measures against a moment of the app's own", () => {
  expect(draw({ to: NOW, now: NOW - 5000 }).text).toBe("0:05");
});

test("an unreadable end is a dash, not over", () => {
  expect(draw({ to: "later" })).toEqual({ text: "–", tone: "neutral" });
});

test("counts down each second and ends, without a live region", () => {
  let now = NOW;
  show(<Countdown label="Hold ends" to={NOW + 3000} />, { now: () => now });
  const seen: (string | null)[] = [];
  for (let second = 0; second < 5; second += 1) {
    seen.push(screen.getByRole("timer").textContent);
    act(() => {
      now += 1000;
      jest.advanceTimersByTime(1000);
    });
  }
  expect(seen).toEqual(["0:03", "0:02", "0:01", "Expired", "Expired"]);
  expect(screen.getByRole("timer").getAttribute("aria-live")).toBeNull();
});
