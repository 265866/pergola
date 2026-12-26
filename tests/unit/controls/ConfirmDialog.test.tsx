import { describe, expect, mock, test } from "bun:test";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  ConfirmDialog,
  type ConfirmDialogProps,
  ConfirmHost,
  type ConfirmOptions,
  cancelConfirm,
  confirm,
} from "../../../index";
import { expectFocus, show } from "../../render";
import { expectGone } from "./gone";

const click = (name: string) => userEvent.click(screen.getByRole("button", { name }));
const dialog = (props: Partial<ConfirmDialogProps> = {}) => (
  <ConfirmDialog open onResult={() => {}} title="Delete the key?" action="Delete key" {...props} />
);
const ask = async (options: Partial<ConfirmOptions> = {}) => {
  let answer: Promise<boolean> = Promise.resolve(false);
  await act(async () => {
    answer = confirm({ title: "Delete the key?", action: "Delete key", ...options });
  });
  return { answer };
};

describe("ConfirmDialog", () => {
  test("starts on Cancel, in danger too", async () => {
    show(dialog({ tone: "danger" }));
    await waitFor(() => expectFocus(screen.getByRole("button", { name: "Cancel" })));
    expect(screen.getByRole("alertdialog", { name: "Delete the key?" })).toBeTruthy();
  });

  test("answers once, however often it is pressed", async () => {
    const onResult = mock();
    show(dialog({ onResult }));
    await click("Delete key");
    await click("Delete key");
    await click("Cancel");
    expect(onResult.mock.calls).toEqual([[true]]);
  });

  test("answers again when it is opened again", async () => {
    const onResult = mock();
    const view = show(dialog({ onResult }));
    await click("Cancel");
    view.rerender(dialog({ onResult, open: false }));
    view.rerender(dialog({ onResult }));
    await click("Delete key");
    expect(onResult.mock.calls).toEqual([[false], [true]]);
  });

  test("stays open while it works, shows what failed, and lets the person try again", async () => {
    const onResult = mock();
    let fail = true;
    let finish: () => void = () => {};
    const onConfirm = mock(async () => {
      await new Promise<void>((resolve) => {
        finish = resolve;
      });
      if (fail) throw new Error("The server did not answer.");
    });
    show(dialog({ onResult, onConfirm }));
    await click("Delete key");
    await click("Delete key");
    await userEvent.keyboard("{Escape}");
    await click("Cancel");
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onResult).not.toHaveBeenCalled();
    await act(async () => finish());
    expect(await screen.findByText(/The server did not answer\./)).toBeTruthy();
    fail = false;
    await click("Delete key");
    expect(screen.queryByText(/The server did not answer\./)).toBeNull();
    await act(async () => finish());
    await waitFor(() => expect(onResult.mock.calls).toEqual([[true]]));
  });

  test("waits for the exact text, and Enter in the field answers nothing", async () => {
    const onResult = mock();
    show(dialog({ onResult, typeToConfirm: "staging" }));
    const field = screen.getByRole("textbox", { name: "Type staging to confirm" });
    await userEvent.type(field, "Staging");
    await click("Delete key");
    expect(onResult).not.toHaveBeenCalled();
    await userEvent.clear(field);
    await userEvent.type(field, "staging{Enter}");
    expect(onResult).not.toHaveBeenCalled();
    await click("Delete key");
    expect(onResult.mock.calls).toEqual([[true]]);
  });

  test("only telling, it has one button and every way out is a yes", async () => {
    const onResult = mock();
    show(dialog({ onResult, tellOnly: true, action: "Got it" }));
    expect(screen.getAllByRole("button")).toHaveLength(1);
    await waitFor(() => expectFocus(screen.getByRole("button", { name: "Got it" })));
    await userEvent.keyboard("{Escape}");
    expect(onResult.mock.calls).toEqual([[true]]);
  });
});

describe("confirm()", () => {
  test("resolves with the answer", async () => {
    show(<ConfirmHost />);
    const first = await ask();
    await click("Delete key");
    expect(await first.answer).toBe(true);
    const second = await ask();
    await click("Cancel");
    expect(await second.answer).toBe(false);
  });

  test("a second question cancels the first", async () => {
    show(<ConfirmHost />);
    const first = await ask({ title: "First?" });
    const second = await ask({ title: "Second?", action: "Go on" });
    expect(await first.answer).toBe(false);
    expect(screen.queryByText("First?")).toBeNull();
    await click("Go on");
    expect(await second.answer).toBe(true);
  });

  test("a sign-out cancels it, also while it works", async () => {
    show(<ConfirmHost />);
    const { answer } = await ask({ onConfirm: () => new Promise(() => {}) });
    await click("Delete key");
    act(cancelConfirm);
    expect(await answer).toBe(false);
    await waitFor(() => expectGone(screen.queryByRole("alertdialog")));
  });

  test("is cancelled when its host goes, and says so when there is none", async () => {
    const view = show(<ConfirmHost />);
    const { answer } = await ask();
    view.unmount();
    expect(await answer).toBe(false);
    expect(confirm({ title: "Anyone?", action: "Go" })).rejects.toThrow("ConfirmHost");
  });
});
