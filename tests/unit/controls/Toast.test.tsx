import { afterEach, describe, expect, jest, mock, test } from "bun:test";
import { act, fireEvent, screen } from "@testing-library/react";
import { clearToasts, dismissToast, ToastHost, type ToastOptions, toast } from "../../../index";
import { expectFocus, show } from "../../render";

const say = (options: ToastOptions) => {
  let id = "";
  act(() => {
    id = toast(options);
  });
  return id;
};
const titles = () =>
  [...document.querySelectorAll(".pg-toast-title")].map((title) => title.textContent);

afterEach(() => {
  jest.useRealTimers();
  act(clearToasts);
});

describe("toasts", () => {
  test("a problem interrupts, the rest waits its turn", () => {
    show(<ToastHost />);
    say({ tone: "ok", title: "Saved" });
    say({ tone: "danger", title: "Could not save", detail: "No answer." });
    expect(screen.getByRole("status").textContent).toContain("Saved");
    expect(screen.getByRole("alert").textContent).toContain("No answer.");
  });

  test("quiet ones leave after 4 seconds, or 8 with an action, and problems stay", () => {
    jest.useFakeTimers();
    show(<ToastHost max={4} />);
    say({ tone: "ok", title: "Saved" });
    say({ title: "Removed", action: { id: "undo", label: "Undo", onSelect: () => {} } });
    say({ tone: "warning", title: "Almost full" });
    act(() => void jest.advanceTimersByTime(4100));
    expect(titles()).toEqual(["Removed", "Almost full"]);
    act(() => void jest.advanceTimersByTime(4100));
    expect(titles()).toEqual(["Almost full"]);
    act(() => void jest.advanceTimersByTime(600_000));
    expect(titles()).toEqual(["Almost full"]);
  });

  test("a new one does not start the others again", () => {
    jest.useFakeTimers();
    show(<ToastHost />);
    say({ title: "First" });
    act(() => void jest.advanceTimersByTime(3000));
    say({ title: "Second" });
    act(() => void jest.advanceTimersByTime(1100));
    expect(titles()).toEqual(["Second"]);
  });

  test("too many, and quiet ones leave first", () => {
    show(<ToastHost max={2} />);
    say({ tone: "danger", title: "Problem" });
    say({ tone: "ok", title: "Old" });
    say({ tone: "ok", title: "New" });
    expect(titles()).toEqual(["Problem", "New"]);
  });

  test("a problem that waits comes back when there is room", () => {
    show(<ToastHost max={2} />);
    say({ tone: "danger", title: "One" });
    say({ tone: "danger", title: "Two" });
    const quiet = say({ tone: "ok", title: "Saved" });
    expect(titles()).toEqual(["Two", "Saved"]);
    act(() => dismissToast(quiet));
    expect(titles()).toEqual(["One", "Two"]);
  });

  test("a newer one about the same thing takes the older one's place", () => {
    show(<ToastHost />);
    say({ tone: "danger", title: "It failed", about: "item-1" });
    say({ tone: "danger", title: "Another failed", about: "item-2" });
    say({ tone: "ok", title: "It works again", about: "item-1" });
    expect(titles()).toEqual(["Another failed", "It works again"]);
    act(() => dismissToast({ about: "item-2" }));
    expect(titles()).toEqual(["It works again"]);
  });

  test("its action runs once and closes it", () => {
    const onSelect = mock();
    show(<ToastHost />);
    say({ title: "Removed", action: { id: "undo", label: "Undo", onSelect } });
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(titles()).toEqual([]);
  });

  test("focus goes to the next toast, and then back to where it was", () => {
    show(
      <>
        <button type="button">Save</button>
        <ToastHost />
      </>,
    );
    say({ tone: "danger", title: "One" });
    say({ tone: "danger", title: "Two" });
    const save = screen.getByRole("button", { name: "Save" });
    save.focus();
    fireEvent.keyDown(save, { key: "F6" });
    expect(document.activeElement?.textContent).toContain("Two");
    fireEvent.keyDown(document.activeElement as Element, { key: "Escape" });
    expect(document.activeElement?.textContent).toContain("One");
    fireEvent.keyDown(document.activeElement as Element, { key: "Escape" });
    expect(titles()).toEqual([]);
    expectFocus(save);
  });

  test("the clock stops while focus is inside", () => {
    jest.useFakeTimers();
    show(<ToastHost />);
    say({ title: "Saved" });
    act(() => screen.getByRole("button", { name: "Dismiss" }).focus());
    act(() => void jest.advanceTimersByTime(60_000));
    expect(titles()).toEqual(["Saved"]);
  });

  test("text already on screen follows the provider's text change", () => {
    show(<ToastHost />, { formatText: (text) => text.replace("a@b.c", "•••") });
    say({ title: "Sent to a@b.c", detail: "a@b.c will reply" });
    expect(document.body.textContent).not.toContain("a@b.c");
  });

  test("one said before the page is ready is shown once it is", () => {
    toast({ tone: "danger", title: "Early" });
    show(<ToastHost />);
    expect(titles()).toEqual(["Early"]);
  });
});
