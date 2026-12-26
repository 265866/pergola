import { afterEach, beforeEach, expect, jest, test } from "bun:test";
import { act, fireEvent, renderHook, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import {
  allowLeave,
  ConfirmHost,
  confirmLeave,
  hasUnsaved,
  PergolaProvider,
  type UnsavedGuardOptions,
  useUnsavedGuard,
} from "../../../index";
import { show } from "../../render";

interface Question {
  title: string | undefined;
  body: string | undefined;
  buttons: (string | null)[];
}

/** What the person presses, and every question they were asked. */
let answer = true;
let asked: Question[] = [];

/** Tries to leave, and answers the dialog if one opens. */
async function leave(): Promise<boolean> {
  let going: Promise<boolean> = Promise.resolve(false);
  await act(async () => {
    going = confirmLeave();
  });
  const dialog = document.querySelector<HTMLElement>('[role="alertdialog"][data-open]');
  if (dialog) {
    const [stay, go] = within(dialog).getAllByRole("button");
    asked.push({
      title: within(dialog).getByRole("heading").textContent ?? undefined,
      body: dialog.querySelector(".pg-dialog-body")?.textContent ?? undefined,
      buttons: [stay?.textContent ?? null, go?.textContent ?? null],
    });
    await act(async () => {
      fireEvent.click((answer ? go : stay) as HTMLElement);
    });
  }
  return going;
}

beforeEach(() => {
  jest.useFakeTimers();
  answer = true;
  asked = [];
  show(<ConfirmHost />);
});
afterEach(() => {
  // A pass lasts two seconds, and must not reach the next test.
  act(() => void jest.advanceTimersByTime(2000));
  jest.useRealTimers();
});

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
  expect(await leave()).toBe(true);
  expect(asked).toEqual([]);
  expect(closing()).toBe(false);
});

test("asks before leaving and before closing, only while dirty", async () => {
  const { rerender } = guard(true, { what: "the new schedule" });
  expect(hasUnsaved()).toBe(true);
  expect(closing()).toBe(true);
  answer = false;
  expect(await leave()).toBe(false);
  expect(asked).toEqual([
    {
      title: "Leave without saving?",
      body: "You will lose the new schedule.",
      buttons: ["Stay", "Leave"],
    },
  ]);
  expect(closing()).toBe(true);
  rerender({ dirty: false });
  expect(await leave()).toBe(true);
  expect(closing()).toBe(false);
  expect(asked).toHaveLength(1);
});

test("one question names what several forms would lose, each once", async () => {
  for (const what of ["the schedule", "the note", "the note", "the name"]) guard(true, { what });
  await leave();
  expect(asked.map(({ body }) => body)).toEqual([
    "You will lose the schedule, the note and the name.",
  ]);
  guard(true);
  await leave();
  expect(asked.at(-1)?.body).toBe("You will lose what you changed on this page.");
});

test("a draft that survives moving asks only before the tab closes", async () => {
  guard(true, { when: "close" });
  expect(await leave()).toBe(true);
  expect(asked).toEqual([]);
  expect(closing()).toBe(true);
  expect([hasUnsaved(), hasUnsaved("close")]).toEqual([false, true]);
});

test("allowLeave lets exactly the next move pass", async () => {
  guard(true);
  answer = false;
  allowLeave();
  expect(closing()).toBe(false);
  expect(await leave()).toBe(true);
  expect(await leave()).toBe(false);
  expect(asked).toHaveLength(1);
});

test("a pass that nobody used runs out", async () => {
  guard(true);
  answer = false;
  allowLeave();
  jest.advanceTimersByTime(2000);
  expect(closing()).toBe(true);
  expect(await leave()).toBe(false);
});

test("after a yes the browser does not ask a second time", async () => {
  guard(true);
  expect(await leave()).toBe(true);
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
  await leave();
  expect(asked[0]).toMatchObject({ title: "Ohne Speichern gehen?", body: "den Plan" });
});

test("draws on a server", () => {
  function Form() {
    useUnsavedGuard(true);
    return <p>{String(hasUnsaved())}</p>;
  }
  expect(renderToString(<Form />)).toBe("<p>false</p>");
});
