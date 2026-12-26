import { afterEach, beforeEach, jest } from "bun:test";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { PergolaProvider, type PollContext, type PollOptions, usePoll } from "../../../index";

/** One request that waits until the test answers it. */
export interface Request {
  signal: AbortSignal;
  previous: unknown;
  answer: (data: unknown) => Promise<void>;
  fail: (error: unknown) => Promise<void>;
}

/** A server that answers when the test says so. */
export function server() {
  const reads: Request[] = [];
  const read = ({ signal, previous }: PollContext) =>
    new Promise<string>((resolve, reject) => {
      reads.push({
        signal,
        previous,
        answer: (data) => act(async () => resolve(data as string)),
        fail: (error) => act(async () => reject(error)),
      });
    });
  const at = (index: number) => {
    const one = reads.at(index);
    if (!one) throw new Error("nothing was read");
    return one;
  };
  return { reads, read, at, last: () => at(-1) };
}

export const START = 1_000_000_000;
let hidden = false;
let ahead = 0;

/** Sets the app's clock forward or back. The browser's own count of time goes on as before. */
export const stepClock = (milliseconds: number) => {
  ahead += milliseconds;
};
/** The time that the app reads. */
export const appNow = () => Date.now() + ahead;

export const pass = (milliseconds: number) =>
  act(async () => void jest.advanceTimersByTime(milliseconds));
export const setHidden = (value: boolean) =>
  act(async () => {
    hidden = value;
    document.dispatchEvent(new Event("visibilitychange"));
  });

/** Every test of the file has a pretend clock, and a tab that `setHidden` hides. */
export function pretend(): void {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(START);
    hidden = false;
    ahead = 0;
    Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
  });
  afterEach(() => {
    jest.useRealTimers();
    Reflect.deleteProperty(document, "hidden");
  });
}

export const wrapper = ({ children }: { children: ReactNode }) => (
  <PergolaProvider now={appNow}>{children}</PergolaProvider>
);

export const poll = (options: Partial<PollOptions<string>> & Pick<PollOptions<string>, "read">) =>
  renderHook(
    (more: Partial<PollOptions<string>>) =>
      usePoll<string>({ key: "a", every: 15_000, ...options, ...more }),
    { wrapper, initialProps: {} },
  );
