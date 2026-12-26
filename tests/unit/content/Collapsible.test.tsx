import { describe, expect, mock, test } from "bun:test";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Button, Collapsible, LineClamp } from "../../../index";
import { show } from "../../render";

describe("Collapsible", () => {
  test("closed content is not in the page, and actions are not in the toggle", async () => {
    show(
      <Collapsible summary="Older copies" actions={<Button>Remove</Button>}>
        inside
      </Collapsible>,
    );
    const toggle = screen.getByRole("button", { name: "Older copies" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText("inside")).toBeNull();
    expect(toggle.contains(screen.getByRole("button", { name: "Remove" }))).toBe(false);
    await userEvent.click(toggle);
    const body = document.getElementById(toggle.getAttribute("aria-controls") ?? "");
    expect(body?.textContent).toBe("inside");
  });

  test("a half-typed form survives when asked to", async () => {
    show(
      <Collapsible summary="Form" keepMounted defaultOpen>
        <input aria-label="Name" />
      </Collapsible>,
    );
    const field = screen.getByRole<HTMLInputElement>("textbox", { name: "Name" });
    await userEvent.type(field, "half");
    await userEvent.click(screen.getByRole("button", { name: "Form" }));
    expect(screen.queryByRole("textbox")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Form" }));
    expect(screen.getByRole<HTMLInputElement>("textbox").value).toBe("half");
  });

  test("the app may hold the state", async () => {
    const onOpenChange = mock();
    show(
      <Collapsible summary="Held" open={false} onOpenChange={onOpenChange}>
        inside
      </Collapsible>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Held" }));
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(screen.queryByText("inside")).toBeNull();
  });

  test("a clamped text can be opened and closed from outside", async () => {
    const onOpenChange = mock();
    const text = (open: boolean) => (
      <LineClamp lines={2} open={open} onOpenChange={onOpenChange}>
        A long reason
      </LineClamp>
    );
    const { rerender } = show(text(true));
    const button = screen.getByRole("button", { name: "Show less" });
    expect(button.getAttribute("aria-expanded")).toBe("true");
    await userEvent.click(button);
    expect(onOpenChange.mock.calls).toEqual([[false]]);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    rerender(text(false));
    expect(document.querySelector(".pg-clamp-text[data-open]")).toBeNull();
  });
});
