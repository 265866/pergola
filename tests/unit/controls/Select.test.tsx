import { describe, expect, mock, test } from "bun:test";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { Select, type SelectOption, type SelectProps } from "../../../index";
import { toGroups } from "../../../src/controls/options";
import { show } from "../../render";
import { expectGone } from "./gone";

const options: SelectOption[] = [
  { value: "0xA1", label: "Every hour" },
  { value: "0xB2", label: "Every day" },
  { value: "0xC3", label: "All the time", disabledReason: "needs a paid plan" },
];
const select = (props: Partial<SelectProps> = {}) => (
  <Select label="Check" value="0xA1" onChange={() => {}} options={options} {...props} />
);
const control = () => screen.getByRole("combobox", { name: "Check" });

describe("Select", () => {
  test("shows the label, never the raw value", () => {
    const view = show(select());
    expect(control().textContent).toContain("Every hour");
    view.rerender(select({ value: "0xD4" }));
    expect(control().textContent).toBe("Not in the list");
    view.rerender(select({ value: "0xD4", missingLabel: () => "An old choice" }));
    expect(control().textContent).toBe("An old choice");
    view.rerender(select({ value: null, placeholder: "Choose" }));
    expect(control().textContent).toBe("Choose");
  });

  test("chooses, says why an option is blocked, and closes", async () => {
    const onChange = mock();
    show(select({ onChange }));
    await userEvent.click(control());
    const blocked = await screen.findByRole("option", { name: /All the time/ });
    expect(blocked.textContent).toContain("needs a paid plan");
    await userEvent.click(blocked);
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("option", { name: "Every day" }));
    expect(onChange.mock.calls).toEqual([["0xB2"]]);
    await waitFor(() => expect(control().getAttribute("aria-expanded")).toBe("false"));
  });

  test("new options never change the value", async () => {
    const onChange = mock();
    const view = show(select({ onChange }));
    await userEvent.click(control());
    await screen.findByRole("listbox");
    view.rerender(select({ onChange, options: options.slice(1) }));
    expect(onChange).not.toHaveBeenCalled();
    expect(control().textContent).toContain("Not in the list");
  });

  test("disabled, it keeps focus and does not open", async () => {
    show(select({ disabled: true }));
    control().focus();
    await userEvent.click(control());
    await userEvent.keyboard("{ArrowDown}");
    expectGone(screen.queryByRole("listbox"));
    expect(control().getAttribute("aria-disabled")).toBe("true");
    expect(document.activeElement === control()).toBe(true);
  });

  test("the browser's own has the same words, value and blocked options", () => {
    const onChange = mock();
    show(select({ native: "always", onChange, value: "0xD4" }));
    const native = control() as HTMLSelectElement;
    expect(native.selectedOptions[0]?.textContent).toBe("Not in the list");
    expect(screen.getByRole<HTMLOptionElement>("option", { name: /paid/ }).disabled).toBe(true);
    fireEvent.change(native, { target: { value: "0xB2" } });
    expect(onChange).toHaveBeenCalledWith("0xB2");
  });

  test("a server draws the browser's own", () => {
    const html = renderToString(select());
    expect(html).toContain("<select");
    expect(html).not.toContain("style=");
  });

  test("gathers options under their headings, and leaves the rest in place", () => {
    const list = [
      { id: 1 },
      { id: 2, group: "A" },
      { id: 3, group: "B" },
      { id: 4, group: "A" },
      { id: 5 },
    ];
    expect(toGroups(list).map(({ name, items }) => [name, items.map(({ id }) => id)])).toEqual([
      [null, [1]],
      ["A", [2, 4]],
      ["B", [3]],
      [null, [5]],
    ]);
  });
});
