import { describe, expect, mock, test } from "bun:test";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { Combobox, type ComboboxOption, type ComboboxPickProps } from "../../../index";
import { show } from "../../render";
import { expectGone } from "./gone";

const options: ComboboxOption[] = [
  { value: "1", label: "Blue whale", search: "ocean" },
  { value: "2", label: "Red fox" },
  { value: "3", label: "Grey wolf", disabledReason: "Not here" },
];
const pick = (props: Partial<ComboboxPickProps> = {}) => (
  <Combobox
    label="Animal"
    options={options}
    value={null}
    onChange={() => {}}
    placeholder="Choose"
    searchFrom={0}
    {...props}
  />
);
const trigger = () => screen.getByRole("combobox", { name: "Animal", expanded: false });
const shown = () => screen.queryAllByRole("option").map((option) => option.textContent);
const openAndType = async (text: string) => {
  await userEvent.click(trigger());
  await userEvent.type(await findInput(), text);
};
const findInput = () =>
  waitFor(() => {
    const input = document.querySelector<HTMLInputElement>(".pg-combobox-popup input");
    if (!input) throw new Error("no search field");
    return input;
  });

describe("Combobox", () => {
  test("shows the label, the placeholder, or that the value is not listed", () => {
    const view = show(pick());
    expect(trigger().textContent).toBe("Choose");
    view.rerender(pick({ value: "2" }));
    expect(trigger().textContent).toBe("Red fox");
    view.rerender(pick({ value: "9" }));
    expect(trigger().textContent).toBe("Not in the list");
    view.rerender(pick({ value: "9", missingLabel: (value) => `Older ${value}` }));
    expect(trigger().textContent).toBe("Older 9");
  });

  test("finds every typed word in any order, in the extra words too", async () => {
    show(pick());
    await openAndType("whale BLUE");
    await waitFor(() => expect(shown()).toEqual(["Blue whale"]));
    await userEvent.clear(await findInput());
    await userEvent.type(await findInput(), "ocean");
    await waitFor(() => expect(shown()).toEqual(["Blue whale"]));
  });

  test("uses the app's own match", async () => {
    show(pick({ filter: (option, query) => option.value === query }));
    await openAndType("2");
    await waitFor(() => expect(shown()).toEqual(["Red fox"]));
  });

  test("chooses once, and a blocked option does nothing", async () => {
    const onChange = mock();
    show(pick({ onChange }));
    await userEvent.click(trigger());
    await userEvent.click(await screen.findByRole("option", { name: /Grey wolf/ }));
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("option", { name: "Red fox" }));
    expect(onChange.mock.calls).toEqual([["2"]]);
  });

  test("offers to make a new one, except when it exists", async () => {
    const onCreate = mock();
    const onChange = mock();
    show(pick({ onCreate, onChange }));
    await openAndType("red FOX");
    await waitFor(() => expect(shown()).toEqual(["Red fox"]));
    await userEvent.clear(await findInput());
    await userEvent.type(await findInput(), "Otter ");
    await userEvent.click(await screen.findByRole("option", { name: 'Create "Otter"' }));
    expect(onCreate.mock.calls).toEqual([["Otter"]]);
    expect(onChange).not.toHaveBeenCalled();
  });

  test("disabled, it does not open", async () => {
    show(pick({ disabled: true }));
    await userEvent.click(trigger());
    expectGone(screen.queryByRole("listbox"));
    expect(trigger().getAttribute("aria-disabled")).toBe("true");
  });

  test("free text takes anything, and says when a suggestion was picked", async () => {
    const onPick = mock();
    function Free() {
      const [value, setValue] = useState("");
      return (
        <Combobox
          mode="free"
          label="Animal"
          options={options}
          value={value}
          onChange={setValue}
          onPick={onPick}
        />
      );
    }
    show(<Free />);
    const field = screen.getByRole<HTMLInputElement>("combobox", { name: "Animal" });
    await userEvent.type(field, "A new animal");
    expect(field.value).toBe("A new animal");
    expect(onPick).not.toHaveBeenCalled();
    await userEvent.clear(field);
    await userEvent.type(field, "fox");
    await userEvent.click(await screen.findByRole("option", { name: "Red fox" }));
    expect(field.value).toBe("2");
    expect(onPick.mock.calls).toEqual([[options[1]]]);
  });
});
