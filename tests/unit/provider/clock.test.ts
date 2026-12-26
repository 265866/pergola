import { afterEach, beforeEach, expect, jest, test } from "bun:test";
import { formatAge } from "../../../index";
import { ageChange } from "../../../src/hooks/age";
import { createClock } from "../../../src/provider/clock";

const START = 1_000_000_000;
let now = START;
/** The timers that are set now, and how many ever were. Bun's own count keeps a cleared one. */
const running = new Set<unknown>();
let started = 0;
let restore = () => {};

beforeEach(() => {
  jest.useFakeTimers();
  now = START;
  running.clear();
  started = 0;
  const { setInterval: set, clearInterval: clear } = globalThis;
  globalThis.setInterval = ((run: () => void, wait?: number) => {
    started += 1;
    const id = set(run, wait);
    running.add(id);
    return id;
  }) as typeof setInterval;
  globalThis.clearInterval = ((id: ReturnType<typeof setInterval>) => {
    running.delete(id);
    clear(id);
  }) as typeof clearInterval;
  restore = () => Object.assign(globalThis, { setInterval: set, clearInterval: clear });
});
afterEach(() => {
  setHidden(false);
  restore();
  jest.useRealTimers();
});

function setHidden(hidden: boolean) {
  Object.defineProperty(document, "hidden", { configurable: true, value: hidden });
  document.dispatchEvent(new Event("visibilitychange"));
}

/** Lets time pass a millisecond at a time where a timer is late, and by the second otherwise. */
const pass = (seconds: number, late = 0) => {
  for (let second = 0; second < seconds; second += 1) {
    now += 1000 + late;
    jest.advanceTimersByTime(1000);
    now -= late;
  }
};

const every = (step: number) => (at: number) => (Math.floor(at / step) + 1) * step;

test("wakes only for the next change, and only who is due", () => {
  const clock = createClock(() => now);
  const calls = { second: 0, minute: 0 };
  const stopSecond = clock.subscribe(() => {
    calls.second += 1;
  }, every(1000));
  const stopMinute = clock.subscribe(() => {
    calls.minute += 1;
  }, every(60_000));
  pass(60);
  expect(calls).toEqual({ second: 60, minute: 1 });
  stopSecond();
  started = 0;
  pass(60);
  expect(calls).toEqual({ second: 60, minute: 2 });
  expect(started).toBeLessThanOrEqual(2);
  stopMinute();
  expect(running.size).toBe(0);
});

test("sleeps while the tab is hidden, and is right at once on return", () => {
  const clock = createClock(() => now);
  const seen: number[] = [];
  const stop = clock.subscribe(() => seen.push(clock.get()), every(1000));
  setHidden(true);
  expect(running.size).toBe(0);
  pass(3600);
  expect(seen).toEqual([]);
  setHidden(false);
  expect(seen).toEqual([START + 3_600_000]);
  pass(1);
  expect(seen).toHaveLength(2);
  stop();
  expect(running.size).toBe(0);
});

test("a late timer never skips a second", () => {
  const clock = createClock(() => now);
  const at = START - 7999;
  const seen: string[] = [];
  const stop = clock.subscribe(
    () => seen.push(formatAge(at, clock.get())),
    (from) => ageChange(at, from),
  );
  pass(1, 0);
  pass(1, 4);
  pass(1, 1);
  pass(1, 9);
  expect(seen).toEqual(["8 s ago", "9 s ago", "10 s ago", "11 s ago"]);
  stop();
});

test("a clock that is set, or comes from somewhere else, reaches everyone", () => {
  const clock = createClock(() => now);
  let calls = 0;
  const stop = clock.subscribe(
    () => {
      calls += 1;
    },
    (from) => from + 3_600_000,
  );
  now -= 86_400_000;
  jest.advanceTimersByTime(60_000);
  expect(calls).toBe(1);
  expect(clock.get()).toBe(START - 86_400_000);
  clock.setSource(() => 5000);
  expect(calls).toBe(2);
  expect(clock.get()).toBe(5000);
  stop();
});

test("someone who comes later is told the time now, however long the clock has slept", () => {
  const clock = createClock(() => now);
  const stop = clock.subscribe(() => {}, every(3_600_000));
  now += 45_000;
  expect(clock.get()).toBe(START + 45_000);
  stop();
});

/** Moments ahead and behind, a second apart, against the words themselves. */
test("an age is never read late: within a second at first, and within half a minute later", () => {
  for (const at of [START, START + 137, START + 200_123, START + 7_300_500]) {
    let due = Number.NEGATIVE_INFINITY;
    let shown = "";
    for (let moment = START; moment < START + 7_500_000; moment += 1000) {
      if (moment >= due) {
        shown = formatAge(at, moment);
        due = ageChange(at, moment);
        expect(due).toBeGreaterThan(moment);
      }
      const slack = Math.abs(moment - at) < 60_000 ? 0 : 30_000;
      const right = shown === formatAge(at, moment) || shown === formatAge(at, moment - slack);
      if (!right) expect(`${shown} at ${moment - at}`).toBe(formatAge(at, moment));
    }
  }
});

test("gives the time to the millisecond when asked for it, and stays asleep", () => {
  const clock = createClock(() => now);
  const calls: number[] = [];
  const stop = clock.subscribe(() => calls.push(clock.get()), every(60_000));
  const before = clock.get();
  started = 0;
  now += 700;
  expect(clock.exact()).toBe(START + 700);
  // What the page shows does not move with it.
  expect(clock.get()).toBe(before);
  expect(calls).toEqual([]);
  expect(started).toBe(0);
  stop();
});
