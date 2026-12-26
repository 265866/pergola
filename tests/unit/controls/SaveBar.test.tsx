import { describe, expect, mock, test } from "bun:test";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SaveBar, type SaveBarProps } from "../../../index";
import { show } from "../../render";
import { expectGone } from "./gone";

const bar = (props: Partial<SaveBarProps> = {}) => (
  <SaveBar open status="3 unsaved changes" {...props} />
);
const height = () => document.documentElement.style.getPropertyValue("--pg-save-bar-height");

describe("SaveBar", () => {
  test("draws nothing until there is something to save, and takes no focus", () => {
    const view = show(bar({ open: false }));
    expectGone(screen.queryByRole("region"));
    view.rerender(bar());
    expect(screen.getByRole("region", { name: "Unsaved changes" })).toBeTruthy();
    expect(document.activeElement === document.body).toBe(true);
    expect(height()).toBe("0px");
  });

  test("keeps its last words while it leaves, then goes", async () => {
    const view = show(bar());
    view.rerender(bar({ open: false, status: "0 unsaved changes" }));
    expect(document.body.textContent).toContain("3 unsaved changes");
    expect(document.body.textContent).not.toContain("0 unsaved");
    expect(height()).toBe("");
    await waitFor(() => expectGone(document.querySelector(".pg-save-bar")));
  });

  test("saves and discards, and ignores both while busy", async () => {
    const onSave = mock();
    const onDiscard = mock();
    const view = show(bar({ onSave, onDiscard, saveLabel: "Review and save" }));
    await userEvent.click(screen.getByRole("button", { name: "Review and save" }));
    await userEvent.click(screen.getByRole("button", { name: "Discard" }));
    view.rerender(bar({ onSave, onDiscard, busy: true }));
    await userEvent.click(screen.getByRole("button", { name: "Saving" }));
    await userEvent.click(screen.getByRole("button", { name: "Discard" }));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onDiscard).toHaveBeenCalledTimes(1);
  });

  test("submits a form elsewhere on the page, unless it is blocked", async () => {
    const onSubmit = mock((event: { preventDefault: () => void }) => event.preventDefault());
    const page = (props: Partial<SaveBarProps>) => (
      <>
        <form id="settings" onSubmit={onSubmit} />
        {bar({ form: "settings", ...props })}
      </>
    );
    const view = show(page({}));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    view.rerender(page({ disabledReason: "Give it a name first." }));
    const save = screen.getByRole("button", { name: "Save" });
    await userEvent.click(save);
    expect(onSubmit).toHaveBeenCalledTimes(1);
    const reason = document.getElementById(save.getAttribute("aria-describedby") ?? "");
    expect(reason?.textContent).toBe("Give it a name first.");
  });

  test("says what failed, and tries again", async () => {
    const onRetry = mock();
    show(bar({ error: "The server did not answer.", onRetry }));
    expect(screen.getByRole("alert").textContent).toContain("The server did not answer.");
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  test("in a card it reserves no space on the page", () => {
    show(bar({ placement: "inline" }));
    expect(height()).toBe("");
  });
});
