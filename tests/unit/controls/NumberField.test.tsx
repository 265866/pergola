import { describe, expect, mock, test } from "bun:test";
import { act, fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { FormField, NumberField, type NumberFieldProps } from "../../../index";
import { readNumber } from "../../../src/controls/number";
import { show } from "../../render";

function Field({ start = "60", ...rest }: { start?: string } & Partial<NumberFieldProps>) {
  const [text, setText] = useState(start);
  return <NumberField label="Every" value={text} onValueChange={setText} {...rest} />;
}
const input = () => screen.getByRole<HTMLInputElement>("spinbutton");
const type = async (text: string) => {
  await userEvent.clear(input());
  await userEvent.type(input(), text);
};

describe("reading a number", () => {
  test.each(["9007199254740990.5", "1234567890.12345678", "0.12345678901234567"])(
    "%p is refused, because a number cannot hold all of it",
    (text) => {
      expect(readNumber(text, {})).toEqual({ number: null, problem: "large" });
    },
  );
  test.each([
    ["9007199254740991", 9007199254740991],
    ["9007199254740991.000", 9007199254740991],
    ["000000000000000000.5", 0.5],
    ["123456789012.345", 123456789012.345],
  ])("%p still is %p", (text, number) => {
    expect(readNumber(text, {})).toEqual({ number, problem: null });
  });

  test.each([
    ["60", 60],
    [" 7.50 ", 7.5],
    [".5", 0.5],
    ["5.", 5],
    ["-3", -3],
    ["\u22123", -3],
    ["0", 0],
  ])("%p is %p", (text, number) => {
    expect(readNumber(text, {})).toEqual({ number, problem: null });
  });

  test.each(["12e", "1e3", "1,000", "12 minutes", "0x10", "-", ".", "Infinity", "1.2.3"])(
    "%p is not a number",
    (text) => {
      expect(readNumber(text, {})).toEqual({ number: null, problem: "unreadable" });
    },
  );

  test("empty text is nothing, not zero and not a mistake", () => {
    expect(readNumber("  ", { min: 5 })).toEqual({ number: null, problem: null });
  });

  test("holds to its limits, and to what a JavaScript number can hold", () => {
    expect(readNumber("5", { min: 5, max: 9 }).number).toBe(5);
    expect(readNumber("4", { min: 5 }).problem).toBe("range");
    expect(readNumber("10", { max: 9 }).problem).toBe("range");
    expect(readNumber("5.0", { integer: true }).problem).toBe("whole");
    expect(readNumber("9007199254740993", {}).problem).toBe("large");
  });

  test("takes a number only when it is the one that was typed", () => {
    for (const [text, number] of [
      ["0.1", 0.1],
      ["-0.10", -0.1],
      ["+007.50", 7.5],
      ["0.0000001", 1e-7],
      [".000", 0],
      ["100", 100],
      ["123456789012345.5", 123456789012345.5],
      ["9007199254740991.0", 9007199254740991],
      [`0.${"0".repeat(299)}1`, 1e-300],
    ] as const) {
      expect([text, readNumber(text, {})]).toEqual([text, { number, problem: null }]);
    }
    for (const text of [
      `0.${"0".repeat(324)}1`,
      `-0.${"0".repeat(324)}1`,
      `0.${"0".repeat(323)}7`,
      "0.10000000000000001",
      "9007199254740990.5",
      "9007199254740992",
    ]) {
      expect([text, readNumber(text, {})]).toEqual([text, { number: null, problem: "large" }]);
    }
  });
});

describe("NumberField", () => {
  test("gives the text, and a number only when there is one", () => {
    const onValueChange = mock();
    show(<NumberField label="Every" value="60" min={5} onValueChange={onValueChange} />);
    fireEvent.change(input(), { target: { value: "12e" } });
    fireEvent.change(input(), { target: { value: "2" } });
    fireEvent.change(input(), { target: { value: "30" } });
    expect(onValueChange.mock.calls).toEqual([
      ["12e", null],
      ["2", null],
      ["30", 30],
    ]);
  });

  test("keeps unreadable text, and says so when the field is left", async () => {
    show(<Field min={5} max={90} />);
    await type("2");
    expect(screen.queryByText("Enter a number from 5 to 90")).toBeNull();
    await userEvent.tab();
    expect(input().value).toBe("2");
    expect(input().getAttribute("aria-invalid")).toBe("true");
    const message = screen.getByText("Enter a number from 5 to 90");
    expect(input().getAttribute("aria-describedby")).toBe(message.id);
    await type("20");
    expect(input().hasAttribute("aria-invalid")).toBe(false);
  });

  test("commits on Enter and on leaving, once each, and only a change", async () => {
    const onCommit = mock();
    show(<Field savedValue="60" onCommit={onCommit} />);
    await userEvent.click(input());
    await userEvent.tab();
    expect(onCommit).not.toHaveBeenCalled();
    await type("30{Enter}");
    expect(onCommit.mock.calls).toEqual([[30]]);
    await userEvent.tab();
    expect(onCommit).toHaveBeenCalledTimes(1);
    await type("45");
    await userEvent.tab();
    expect(onCommit.mock.calls).toEqual([[30], [45]]);
  });

  test("going back to the old number before a save has come through is a change", async () => {
    const onCommit = mock();
    show(<Field savedValue="60" onCommit={onCommit} />);
    await type("30{Enter}");
    await type("60{Enter}");
    expect(onCommit.mock.calls).toEqual([[30], [60]]);
  });

  test("Enter tries a save that failed again", async () => {
    const onCommit = mock();
    show(<Field savedValue="60" onCommit={onCommit} />);
    await type("30{Enter}");
    await userEvent.keyboard("{Enter}");
    expect(onCommit.mock.calls).toEqual([[30], [30]]);
  });

  test("never commits what it cannot read", async () => {
    const onCommit = mock();
    show(<Field savedValue="60" onCommit={onCommit} />);
    await type("12e{Enter}");
    await userEvent.tab();
    expect(onCommit).not.toHaveBeenCalled();
  });

  test("Escape goes back to the saved number, and commits nothing", async () => {
    const onCommit = mock();
    const outside = mock();
    show(
      // biome-ignore lint/a11y/noStaticElementInteractions: it stands for a dialog that listens.
      <div onKeyDown={outside}>
        <Field savedValue="60" onCommit={onCommit} />
      </div>,
    );
    await type("30");
    outside.mockClear();
    await userEvent.keyboard("{Escape}");
    expect(input().value).toBe("60");
    expect(outside).not.toHaveBeenCalled();
    await userEvent.keyboard("{Escape}");
    expect(outside).toHaveBeenCalledTimes(1);
    await userEvent.tab();
    expect(onCommit).not.toHaveBeenCalled();
  });

  test("a value from outside waits, where the field commits, until the person is done, and shows once they are", async () => {
    let refresh: (text: string) => void = () => {};
    function App() {
      const [text, setText] = useState("60");
      refresh = setText;
      return <NumberField label="Every" value={text} onValueChange={setText} onCommit={() => {}} />;
    }
    const { rerender } = show(<App />);
    await type("3");
    act(() => refresh("99"));
    rerender(<App />);
    expect(input().value).toBe("3");
    await userEvent.type(input(), "0{Enter}");
    expect(input().value).toBe("30");
    act(() => refresh("99"));
    rerender(<App />);
    expect(input().value).toBe("99");
  });

  test("shows an easier reading, and leaves a field's own error alone", () => {
    show(
      <>
        <Field start="150" reading="2 h 30 min" />
        <FormField label="Days" error="The server refused it.">
          <NumberField value="x" onValueChange={() => {}} />
        </FormField>
      </>,
    );
    expect(screen.getByText("2 h 30 min")).toBeTruthy();
    expect(screen.queryByText("Enter a number")).toBeNull();
    expect(screen.getByRole("spinbutton", { name: "Days" }).getAttribute("aria-invalid")).toBe(
      "true",
    );
  });

  test("an app that keeps the text itself is never told of text that it has dropped", async () => {
    const heard: string[] = [];
    let answer: (text: string) => void = () => {};
    function App() {
      const [value, setValue] = useState("10");
      answer = setValue;
      return (
        <NumberField
          label="Every"
          value={value}
          onValueChange={(text) => {
            heard.push(text);
            setValue(text);
          }}
        />
      );
    }
    show(<App />);
    await type("10");
    // A save from before has come through, and the app shows what it saved.
    act(() => answer("32"));
    expect(input().value).toBe("32");
    heard.length = 0;
    await userEvent.tab();
    expect([heard, input().value]).toEqual([[], "32"]);
  });

  test("is a spin button with its number and limits, and says so of nothing else", () => {
    const { rerender } = show(
      <NumberField label="Every" value="60" min={5} max={90} onValueChange={() => {}} />,
    );
    const states = () =>
      ["role", "aria-valuenow", "aria-valuemin", "aria-valuemax"].map((name) =>
        input().getAttribute(name),
      );
    expect(states()).toEqual(["spinbutton", "60", "5", "90"]);
    rerender(<NumberField label="Every" value="12e" onValueChange={() => {}} />);
    expect(states()).toEqual(["spinbutton", null, null, null]);
  });

  test.each([
    ["60", "ArrowUp", {}, "61"],
    ["60", "ArrowDown", { step: 15 }, "45"],
    ["0.1", "ArrowUp", { step: 0.2 }, "0.3"],
    ["1.25", "ArrowDown", { step: 0.1 }, "1.15"],
    ["0", "ArrowDown", {}, "-1"],
    ["-1", "ArrowUp", {}, "0"],
    ["", "ArrowUp", {}, "1"],
    ["", "ArrowUp", { min: 5 }, "5"],
    ["", "ArrowDown", { max: -3 }, "-3"],
    ["90", "ArrowUp", { max: 90 }, "90"],
    ["2", "ArrowUp", { min: 5 }, "5"],
    ["200", "ArrowDown", { max: 90 }, "90"],
    ["1.5", "ArrowUp", { integer: true }, "2"],
    ["1.5", "ArrowDown", { integer: true }, "1"],
    ["12e", "ArrowUp", {}, "12e"],
    ["9007199254740993", "ArrowUp", {}, "9007199254740993"],
    ["60", "ArrowUp", { disabled: true }, "60"],
  ] as const)("%p and %s with %p is %p", async (start, key, props, end) => {
    show(<Field start={start} {...props} />);
    await userEvent.click(input());
    await userEvent.keyboard(`{${key}}`);
    expect(input().value).toBe(end);
  });

  test.each([1e-104, 5e-324])(
    "a step of %p leaves the field alone, and is not zero",
    async (step) => {
      const small = `0.${"0".repeat(103)}4`;
      for (const start of [small, `-${small}`, ""]) {
        for (const key of ["{ArrowUp}", "{ArrowDown}"]) {
          const onCommit = mock();
          const view = show(<Field start={start} step={step} onCommit={onCommit} />);
          const field = screen.getByRole<HTMLInputElement>("spinbutton");
          await userEvent.type(field, `${key}{Enter}`);
          expect([field.value, onCommit.mock.calls]).toEqual([start, []]);
          view.unmount();
        }
      }
    },
  );

  test("a limit too small to write out is not zero either", async () => {
    show(<Field start="" min={1e-104} />);
    await userEvent.click(input());
    await userEvent.keyboard("{ArrowDown}");
    expect(input().value).toBe("");
  });

  test("a step is committed when the field is left, and Escape takes it back", async () => {
    const onCommit = mock();
    show(<Field savedValue="60" onCommit={onCommit} />);
    await userEvent.click(input());
    await userEvent.keyboard("{ArrowUp}{ArrowUp}");
    expect(onCommit).not.toHaveBeenCalled();
    await userEvent.tab();
    expect(onCommit.mock.calls).toEqual([[62]]);
    await userEvent.click(input());
    await userEvent.keyboard("{ArrowUp}{Escape}");
    expect(input().value).toBe("60");
  });
});
