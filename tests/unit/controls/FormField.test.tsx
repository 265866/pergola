import { describe, expect, test } from "bun:test";
import { fireEvent, screen } from "@testing-library/react";
import {
  Combobox,
  FieldGroup,
  FormField,
  focusFirstInvalid,
  SegmentedControl,
  Select,
  Switch,
  TextField,
} from "../../../index";
import { expectFocus, show } from "../../render";
import { expectGone } from "./gone";

const field = <TextField value="x" onValueChange={() => {}} />;
const descriptionOf = (element: Element) =>
  (element.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent);

describe("FormField", () => {
  test("names and describes the control inside", () => {
    show(
      <FormField label="Name" hint="Shown in alerts." optional required>
        {field}
      </FormField>,
    );
    const input = screen.getByRole("textbox", { name: "Name" });
    expect(descriptionOf(input)).toEqual(["optional", "Shown in alerts."]);
    expect(input.getAttribute("aria-required")).toBe("true");
    expect(input.hasAttribute("aria-invalid")).toBe(false);
    expect(screen.getByText("optional")).toBeTruthy();
  });

  test("a control that may stay empty says so, with an error and in every kind of control too", () => {
    const pick = {
      label: "Kind",
      options: [{ value: "a", label: "A" }],
      value: null,
      onChange: () => {},
    };
    for (const control of [field, <Select key="s" {...pick} />, <Combobox key="c" {...pick} />]) {
      const view = show(
        <FormField label="Name" optional error="Taken.">
          {control}
        </FormField>,
      );
      const input = screen.getByRole(control === field ? "textbox" : "combobox", { name: "Name" });
      expect(descriptionOf(input)).toEqual(["optional", "Taken."]);
      view.rerender(<FormField label="Name">{control}</FormField>);
      expect(descriptionOf(input)).toEqual([]);
      view.unmount();
    }
  });

  test("an error takes the hint's place and points only at what is drawn", () => {
    show(
      <FormField label="Name" hint="Shown in alerts." warning="Used elsewhere." error="Taken.">
        {field}
      </FormField>,
    );
    const input = screen.getByRole("textbox");
    expect(descriptionOf(input)).toEqual(["Taken."]);
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(screen.queryByText("Shown in alerts.")).toBeNull();
    expectGone(screen.queryByRole("alert"));
  });

  test("a hint that says what is allowed can stay beside the error, and is read first", () => {
    show(
      <FormField
        label="Name"
        hint="Shown in alerts."
        warning="Used elsewhere."
        error="Taken."
        keepHint
      >
        {field}
      </FormField>,
    );
    const input = screen.getByRole("textbox");
    expect(descriptionOf(input)).toEqual(["Shown in alerts.", "Taken."]);
    expect(input.getAttribute("aria-invalid")).toBe("true");
  });

  test("a warning keeps the hint, and does not mark the control as wrong", () => {
    show(
      <FormField label="Name" hint="Shown in alerts." warning="Used elsewhere.">
        {field}
      </FormField>,
    );
    const input = screen.getByRole("textbox");
    expect(descriptionOf(input)).toEqual(["Shown in alerts.", "Used elsewhere."]);
    expect(input.hasAttribute("aria-invalid")).toBe(false);
  });

  test("an empty error is no error", () => {
    show(
      <FormField label="Name" error="">
        {field}
      </FormField>,
    );
    expect(screen.getByRole("textbox").hasAttribute("aria-invalid")).toBe(false);
  });

  test("wires an input of the app's own", () => {
    show(
      <FormField label="Address" error="No such address.">
        {(control) => <input {...control} />}
      </FormField>,
    );
    const input = screen.getByRole("textbox", { name: "Address" });
    expect(descriptionOf(input)).toEqual(["No such address."]);
  });

  test("names a select and a switch too", () => {
    show(
      <>
        <FormField label="Check">
          <Select value="a" onChange={() => {}} options={[{ value: "a", label: "Daily" }]} />
        </FormField>
        <FormField label="Alerts" hint="By email.">
          <Switch label="Alerts" hideLabel checked onChange={() => {}} />
        </FormField>
      </>,
    );
    expect(screen.getByRole("combobox", { name: "Check" }).textContent).toContain("Daily");
    expect(descriptionOf(screen.getByRole("switch", { name: "Alerts" }))).toEqual(["By email."]);
  });

  test("a group is a fieldset with its legend and message", () => {
    show(
      <FieldGroup legend="Quiet hours" error="They overlap." hint="At night.">
        {field}
      </FieldGroup>,
    );
    const group = screen.getByRole("group", { name: "Quiet hours" });
    expect(descriptionOf(group)).toEqual(["They overlap."]);
  });

  test("moves focus to the first wrong control, also inside a radio group", () => {
    show(
      <form>
        <input aria-label="Fine" />
        <SegmentedControl
          label="Condition"
          invalid
          value={null}
          onChange={() => {}}
          options={[
            { value: "new", label: "New", disabledReason: "None left." },
            { value: "used", label: "Used" },
          ]}
        />
        <input aria-label="Later" aria-invalid="true" />
      </form>,
    );
    const form = document.querySelector("form") as HTMLElement;
    expect(focusFirstInvalid(form)).toBe(true);
    expectFocus(screen.getByRole("radio", { name: "Used" }));
    for (const wrong of form.querySelectorAll("[aria-invalid]"))
      wrong.removeAttribute("aria-invalid");
    expect(focusFirstInvalid(form)).toBe(false);
  });

  test("an app can hide addresses in every text it shows", () => {
    show(
      <FormField label="Mail a@b.c" hint="a@b.c gets it">
        {field}
      </FormField>,
      { formatText: (text) => text.replace("a@b.c", "•••") },
    );
    expect(document.body.textContent).not.toContain("a@b.c");
    fireEvent.click(screen.getByText("Mail •••"));
  });
});
