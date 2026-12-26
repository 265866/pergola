import { afterEach, describe, expect, jest, mock, test } from "bun:test";
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import {
  FormField,
  NumberField,
  SegmentedControl,
  SettingRow,
  type SettingRowProps,
  Switch,
  useFieldControl,
} from "../../../index";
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

  test("nor has a fact with markup, or a group of buttons", () => {
    const choice = {
      label: "Sort",
      value: "a",
      onChange: () => {},
      options: [
        { value: "a", label: "Name" },
        { value: "b", label: "Size" },
      ],
    };
    for (const inside of [<b key="b">Now</b>, <SegmentedControl key="c" {...choice} />]) {
      const view = show(
        <>
          <SettingRow label="Row">{inside}</SettingRow>
          <FormField label="Field">{inside}</FormField>
        </>,
      );
      expect(document.querySelectorAll("label")).toHaveLength(0);
      expect(screen.getByText("Row").className).toBe("pg-setting-label");
      expect(screen.getByText("Field").className).toBe("pg-field-label");
      view.unmount();
    }
  });

  test("a control that comes later, or goes, is named while it is there", () => {
    let put: (isThere: boolean) => void = () => {};
    function Late() {
      const [isThere, setThere] = useState(false);
      put = setThere;
      return isThere ? <NumberField value="60" onValueChange={() => {}} /> : <i>Loading</i>;
    }
    show(
      <SettingRow label="Check every">
        <Late />
      </SettingRow>,
    );
    expect(document.querySelectorAll("label")).toHaveLength(0);
    act(() => put(true));
    expect(screen.getByRole("spinbutton", { name: "Check every" })).toBeTruthy();
    act(() => put(false));
    expect(document.querySelectorAll("label")).toHaveLength(0);
  });

  test("a control of the app's own is named too", () => {
    const Own = () => <input {...useFieldControl()} />;
    show(
      <>
        <SettingRow label="Row">
          <Own />
        </SettingRow>
        <FormField label="Field">{(control) => <input {...control} />}</FormField>
      </>,
    );
    expect(screen.getByRole("textbox", { name: "Row" })).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Field" })).toBeTruthy();
  });

  test("Escape ends the try that was refused", async () => {
    const onCommit = mock();
    function Row({ error }: { error?: string }) {
      const [text, setText] = useState("60");
      return (
        <SettingRow label="Check every" error={error}>
          <NumberField value={text} savedValue="60" onValueChange={setText} onCommit={onCommit} />
        </SettingRow>
      );
    }
    const view = show(<Row />);
    const field = screen.getByRole<HTMLInputElement>("spinbutton");
    await userEvent.clear(field);
    await userEvent.type(field, "72");
    await userEvent.tab();
    view.rerender(<Row error="The server refused it." />);
    await userEvent.click(field);
    await userEvent.keyboard("{Escape}");
    expect(field.value).toBe("60");
    await userEvent.tab();
    await userEvent.click(field);
    await userEvent.keyboard("{Enter}");
    await userEvent.tab();
    expect(onCommit.mock.calls).toEqual([[72]]);
    // The same number again is a new try.
    await userEvent.clear(field);
    await userEvent.type(field, "72");
    await userEvent.tab();
    expect(onCommit.mock.calls).toEqual([[72], [72]]);
  });

  test("a refusal that comes while the field has focus again can be tried again", async () => {
    const onCommit = mock();
    function Row(props: Partial<SettingRowProps>) {
      const [text, setText] = useState("60");
      return (
        <SettingRow label="Check every" {...props}>
          <NumberField value={text} onValueChange={setText} onCommit={onCommit} />
        </SettingRow>
      );
    }
    for (const key of ["{Tab}", "{Enter}"]) {
      onCommit.mockClear();
      const view = show(<Row />);
      const field = screen.getByRole("spinbutton");
      await userEvent.clear(field);
      await userEvent.type(field, "72");
      await userEvent.tab();
      view.rerender(<Row state="saving" />);
      await userEvent.click(field);
      view.rerender(<Row error="The server refused it." />);
      await userEvent.keyboard(key);
      expect(onCommit.mock.calls).toEqual([[72], [72]]);
      view.unmount();
    }
  });

  test("a number that could not be saved is tried again when it is left again", async () => {
    const onCommit = mock();
    const setting = (props: Partial<SettingRowProps>, savedValue: string | undefined) => (
      <SettingRow label="Check every" {...props}>
        <NumberField
          value={draft}
          savedValue={savedValue}
          onValueChange={(text) => {
            draft = text;
          }}
          onCommit={onCommit}
        />
      </SettingRow>
    );
    let draft = "";
    for (const saved of ["60", undefined]) {
      onCommit.mockClear();
      draft = "60";
      const view = show(setting({}, saved));
      const field = screen.getByRole("spinbutton");
      await userEvent.clear(field);
      await userEvent.type(field, "72");
      await userEvent.tab();
      view.rerender(setting({ state: "saving" }, saved));
      expect(onCommit.mock.calls).toEqual([[72]]);
      view.rerender(setting({ error: "The server refused it." }, saved));
      await userEvent.click(field);
      await userEvent.tab();
      expect(onCommit.mock.calls).toEqual([[72], [72]]);
      // It is on its way. Neither leaving nor Enter sends another.
      view.rerender(setting({ error: "The server refused it.", state: "saving" }, saved));
      await userEvent.click(field);
      await userEvent.keyboard("{Enter}");
      await userEvent.tab();
      expect(onCommit).toHaveBeenCalledTimes(2);
      view.rerender(setting({ state: "saved" }, saved && "72"));
      await userEvent.click(field);
      await userEvent.tab();
      expect(onCommit).toHaveBeenCalledTimes(2);
      view.unmount();
    }
  });
});
