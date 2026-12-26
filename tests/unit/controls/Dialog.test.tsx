import { describe, expect, mock, test } from "bun:test";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import {
  Button,
  Dialog,
  type DialogProps,
  FormField,
  isLayerOpen,
  TextField,
} from "../../../index";
import { expectFocus, show } from "../../render";
import { expectGone } from "./gone";

const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 30)));

const base = (props: Partial<DialogProps>) => (
  <Dialog open onClose={() => {}} title="New key" {...props} />
);

describe("Dialog", () => {
  test("is named by its title and described by its description", () => {
    show(base({ description: "Shown once." }));
    const dialog = screen.getByRole("dialog", { name: "New key" });
    const described = document.getElementById(dialog.getAttribute("aria-describedby") ?? "");
    expect(described?.textContent).toBe("Shown once.");
  });

  test("asks to close with a reason, and stays until the app says so", async () => {
    const onClose = mock();
    const view = show(base({ onClose }));
    await settle();
    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose.mock.calls).toEqual([["escape"], ["close-button"]]);
    expect(screen.getByRole("dialog")).toBeTruthy();
    view.rerender(base({ onClose, open: false }));
    await waitFor(() => expectGone(screen.queryByRole("dialog")));
  });

  test("busy, or told not to, it does not ask", async () => {
    const onClose = mock();
    const view = show(base({ onClose, busy: true }));
    await settle();
    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    view.rerender(base({ onClose, closeOnEscape: false }));
    await userEvent.keyboard("{Escape}");
    expect(onClose).not.toHaveBeenCalled();
  });

  test("focus starts on the dialog, not on a button", async () => {
    show(base({ footer: <Button variant="primary">Create</Button> }));
    await waitFor(() => expectFocus(screen.getByRole("dialog")));
  });

  test("says that a layer is open, so page shortcuts stay quiet", () => {
    const view = show(base({}));
    expect(isLayerOpen()).toBe(true);
    view.rerender(base({ open: false }));
    expect(isLayerOpen()).toBe(false);
  });

  test("gives focus back when the app removes it whole, instead of closing it", async () => {
    function App() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <Button onClick={() => setOpen(true)}>Open</Button>
          {open ? base({ onClose: () => setOpen(false) }) : null}
        </>
      );
    }
    show(<App />);
    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    await waitFor(() => expectFocus(screen.getByRole("dialog")));
    await userEvent.keyboard("{Escape}");
    await settle();
    expectFocus(screen.getByRole("button", { name: "Open" }));
  });

  test("finds the button again when a refresh has rebuilt it", async () => {
    function App() {
      const [open, setOpen] = useState(false);
      const [version, setVersion] = useState(1);
      return (
        <main id="pg-main" tabIndex={-1}>
          <Button key={version} onClick={() => setOpen(true)}>
            Edit nightly
          </Button>
          {base({
            open,
            onClose: () => {
              setVersion(2);
              setOpen(false);
            },
          })}
        </main>
      );
    }
    show(<App />);
    const before = screen.getByRole("button", { name: "Edit nightly" });
    await userEvent.click(before);
    await waitFor(() => expectFocus(screen.getByRole("dialog")));
    await userEvent.keyboard("{Escape}");
    await settle();
    expect(before.isConnected).toBe(false);
    expectFocus(screen.getByRole("button", { name: "Edit nightly" }));
  });

  test("never picks another row's button when its own is gone", async () => {
    function App() {
      const [rows, setRows] = useState(["one", "two"]);
      const [open, setOpen] = useState(false);
      return (
        <main id="pg-main" tabIndex={-1}>
          {rows.map((row) => (
            <Button key={row} onClick={() => setOpen(true)}>
              Delete
            </Button>
          ))}
          {base({
            open,
            onClose: () => {
              setRows(["two"]);
              setOpen(false);
            },
          })}
        </main>
      );
    }
    show(<App />);
    await userEvent.click(screen.getAllByRole("button", { name: "Delete" })[0] as HTMLElement);
    await waitFor(() => expectFocus(screen.getByRole("dialog")));
    await userEvent.keyboard("{Escape}");
    await settle();
    expectFocus(document.getElementById("pg-main"));
  });

  test("a field inside is not wired to a field around the dialog", () => {
    show(
      <FormField label="Outside" error="Wrong.">
        {base({ children: <TextField aria-label="Inside" value="" onValueChange={() => {}} /> })}
      </FormField>,
    );
    const inside = screen.getByLabelText("Inside");
    expect(inside.hasAttribute("aria-invalid")).toBe(false);
  });

  test("runs onClosed once it has gone", async () => {
    const onClosed = mock();
    const view = show(base({ onClosed }));
    await settle();
    view.rerender(base({ onClosed, open: false }));
    await waitFor(() => expect(onClosed).toHaveBeenCalledTimes(1));
  });
});
