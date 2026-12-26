import { afterAll, afterEach, beforeEach, expect, jest, spyOn, test } from "bun:test";
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import {
  allowLeave,
  type ConfirmOptions,
  confirmLeave,
  hasUnsaved,
  PergolaProvider,
  type UnsavedGuardOptions,
  useUnsavedGuard,
} from "../../../index";
import * as dialog from "../../../src/controls/ConfirmDialog";

/** Stands in for the dialog, which is another part's work. It answers and notes the question. */
let answer = true;
let asked: ConfirmOptions[] = [];
const ask = spyOn(dialog, "confirm");

beforeEach(() => {
  jest.useFakeTimers();
  answer = true;
  asked = [];
  ask.mockImplementation(async (options: ConfirmOptions) => {
    asked.push(options);
    return answer;
  });
});
afterEach(() => {
  // A pass lasts two seconds, and must not reach the next test.
  jest.advanceTimersByTime(2000);
  jest.useRealTimers();
  ask.mockReset();
});

afterAll(() => ask.mockRestore());

const guard = (dirty: boolean, options?: UnsavedGuardOptions) =>
  renderHook((props: { dirty: boolean }) => useUnsavedGuard(props.dirty, options), {
    initialProps: { dirty },
  });

/** Closes the tab, and says whether the browser would ask. */
function closing(): boolean {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}

test("with nothing unsaved, moves pass and closing does not ask", async () => {
  guard(false);
  expect(hasUnsaved()).toBe(false);
  expect(await confirmLeave()).toBe(true);
  expect(asked).toEqual([]);
  expect(closing()).toBe(false);
});

test("asks before leaving and before closing, only while dirty", async () => {
  const { rerender } = guard(true, { what: "the new schedule" });
  expect(hasUnsaved()).toBe(true);
  expect(closing()).toBe(true);
  answer = false;
  expect(await confirmLeave()).toBe(false);
  expect(asked).toEqual([
    {
      title: "Leave without saving?",
      body: "You will lose the new schedule.",
      action: "Leave",
      cancel: "Stay",
      tone: "danger",
    },
  ]);
  expect(closing()).toBe(true);
  rerender({ dirty: false });
  expect(await confirmLeave()).toBe(true);
  expect(closing()).toBe(false);
  expect(asked).toHaveLength(1);
});

test("one question names what several forms would lose, each once", async () => {
  for (const what of ["the schedule", "the note", "the note", "the name"]) guard(true, { what });
  await confirmLeave();
  expect(asked.map(({ body }) => body)).toEqual([
    "You will lose the schedule, the note and the name.",
  ]);
  guard(true);
  await confirmLeave();
  expect(asked.at(-1)?.body).toBe("You will lose what you changed on this page.");
});

test("a draft that survives moving asks only before the tab closes", async () => {
  guard(true, { when: "close" });
  expect(await confirmLeave()).toBe(true);
  expect(asked).toEqual([]);
  expect(closing()).toBe(true);
  expect([hasUnsaved(), hasUnsaved("close")]).toEqual([false, true]);
});

test("allowLeave lets exactly the next move pass", async () => {
  guard(true);
  answer = false;
  allowLeave();
  expect(closing()).toBe(false);
  expect(await confirmLeave()).toBe(true);
  expect(await confirmLeave()).toBe(false);
  expect(asked).toHaveLength(1);
});

test("a pass that nobody used runs out", async () => {
  guard(true);
  answer = false;
  allowLeave();
  jest.advanceTimersByTime(2000);
  expect(closing()).toBe(true);
  expect(await confirmLeave()).toBe(false);
});

test("after a yes the browser does not ask a second time", async () => {
  guard(true);
  expect(await confirmLeave()).toBe(true);
  expect(closing()).toBe(false);
  jest.advanceTimersByTime(2000);
  expect(closing()).toBe(true);
});

test("a part that is gone guards nothing", async () => {
  guard(true).unmount();
  expect(hasUnsaved("close")).toBe(false);
  expect(closing()).toBe(false);
});

test("the dialog speaks the provider's words", async () => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <PergolaProvider
      labels={{ leaveTitle: "Ohne Speichern gehen?", leaveBody: (what) => what.join("|") }}
    >
      {children}
    </PergolaProvider>
  );
  renderHook(() => useUnsavedGuard(true, { what: "den Plan" }), { wrapper });
  await confirmLeave();
  expect(asked[0]).toMatchObject({ title: "Ohne Speichern gehen?", body: "den Plan" });
});

test("draws on a server", () => {
  function Form() {
    useUnsavedGuard(true);
    return <p>{String(hasUnsaved())}</p>;
  }
  expect(renderToString(<Form />)).toBe("<p>false</p>");
});
