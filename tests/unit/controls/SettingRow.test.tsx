import { afterEach, describe, expect, jest, mock, test } from "bun:test";
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NumberField, SettingRow, type SettingRowProps, Switch } from "../../../index";
import { show } from "../../render";
import { expectGone } from "./gone";

afterEach(() => void jest.useRealTimers());

const row = (props: Partial<SettingRowProps> = {}) => (
  <SettingRow label="Check every" {...props}>
    <NumberField value="60" onValueChange={() => {}} />
  </SettingRow>
);

describe("SettingRow", () => {
  test("names its control, and ties the words and the error to it", () => {
    show(row({ description: "In minutes.", error: "The server refused it." }));
    const field = screen.getByRole("spinbutton", { name: "Check every" });
    const ids = (field.getAttribute("aria-describedby") ?? "").split(" ");
    expect(ids.map((id) => document.getElementById(id)?.textContent)).toEqual([
      "In minutes.",
      "The server refused it.",
    ]);
    expect(field.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByRole("alert").textContent).toBe("The server refused it.");
  });

  test("a press on its words turns a switch", async () => {
    const onChange = mock();
    show(
      <SettingRow label="Send alerts">
        <Switch label="Send alerts" hideLabel checked={false} onChange={onChange} />
      </SettingRow>,
    );
    await userEvent.click(screen.getByText("Send alerts"));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  test("says Saved for a moment, each time", () => {
    jest.useFakeTimers();
    const view = show(row({ state: "saving" }));
    const status = () => screen.getByRole("status").textContent?.trim();
    expect(status()).toBe("Saving");
    view.rerender(row({ state: "saved" }));
    expect(status()).toBe("Saved");
    act(() => void jest.advanceTimersByTime(2600));
    expect(status()).toBe("");
    view.rerender(row({ state: "saving" }));
    view.rerender(row({ state: "saved" }));
    expect(status()).toBe("Saved");
  });

  test("goes back to the default", async () => {
    const onReset = mock();
    show(row({ onReset, tag: "Edited" }));
    await userEvent.click(screen.getByRole("button", { name: "Use default: Check every" }));
    expect(onReset).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Edited")).toBeTruthy();
  });

  test("cannot go back to the default while it is saving", async () => {
    const onReset = mock();
    show(row({ onReset, state: "saving" }));
    const reset = screen.getByRole("button", { name: "Use default: Check every" });
    await userEvent.click(reset);
    expect(onReset).not.toHaveBeenCalled();
    expect(reset.getAttribute("aria-disabled")).toBe("true");
  });

  test("a fact has no label that points at nothing", () => {
    show(<SettingRow label="Folder">/srv/copies</SettingRow>);
    expectGone(document.querySelector("label"));
    expect(screen.getByText("/srv/copies")).toBeTruthy();
  });
});
