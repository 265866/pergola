import { describe, expect, mock, test } from "bun:test";
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type KeyboardEvent, useState } from "react";
import { SearchField, type SearchFieldProps } from "../../../index";
import { expectFocus, show } from "../../render";

const field = () => screen.getByRole<HTMLInputElement>("searchbox", { name: "Search items" });
const wait = (ms: number) => act(() => new Promise((done) => setTimeout(done, ms)));

/** An app that keeps the value, and notes what it was sent. */
function setUp(props: Partial<SearchFieldProps> & { start?: string } = {}) {
  const { start = "", ...rest } = props;
  const sent = mock((_: string) => {});
  let set: (value: string) => void = () => {};
  function App() {
    const [value, setValue] = useState(start);
    set = setValue;
    return (
      <>
        <SearchField
          label="Search items"
          value={value}
          onChange={(next) => {
            sent(next);
            setValue(next);
          }}
          {...rest}
        />
        <button type="button">Next</button>
      </>
    );
  }
  show(<App />);
  return { sent, set: (value: string) => act(() => set(value)) };
}

describe("SearchField", () => {
  test("tells the app about each key at once", async () => {
    const { sent } = setUp();
    await userEvent.type(field(), "tool");
    expect(sent.mock.calls.flat()).toEqual(["t", "to", "too", "tool"]);
    expect(field().value).toBe("tool");
  });

  test("with a wait, it sends once, after the last key", async () => {
    const { sent } = setUp({ settle: 40 });
    await userEvent.type(field(), "tool");
    expect(sent).not.toHaveBeenCalled();
    expect(field().value).toBe("tool");
    await wait(80);
    expect(sent.mock.calls.flat()).toEqual(["tool"]);
  });

  test("Enter sends a waiting value first, then runs", async () => {
    const order: string[] = [];
    show(
      <SearchField
        label="Search items"
        value=""
        settle={5000}
        onChange={(value) => order.push(`change ${value}`)}
        onEnter={(value) => order.push(`enter ${value}`)}
      />,
    );
    await userEvent.type(field(), "ab{Enter}");
    expect(order).toEqual(["change ab", "enter ab"]);
  });

  test("leaving the field does not wait either", async () => {
    const { sent } = setUp({ settle: 5000 });
    await userEvent.type(field(), "ab");
    await userEvent.tab();
    expect(sent.mock.calls.flat()).toEqual(["ab"]);
  });

  test("a value the app sets shows at once and cancels a waiting one", async () => {
    const { sent, set } = setUp({ settle: 40 });
    await userEvent.type(field(), "ab");
    set("from a link");
    expect(field().value).toBe("from a link");
    await wait(80);
    expect(sent).not.toHaveBeenCalled();
  });

  test("an app that answers late never takes back what was typed since", async () => {
    const onChange = mock((_: string) => {});
    const at = (value: string) => (
      <SearchField label="Search items" value={value} onChange={onChange} />
    );
    const view = show(at(""));
    await userEvent.type(field(), "abc");
    view.rerender(at("a"));
    expect(field().value).toBe("abc");
    view.rerender(at("abc"));
    expect(field().value).toBe("abc");
    view.rerender(at("other"));
    expect(field().value).toBe("other");
  });

  test("Escape clears, and a second Escape leaves", async () => {
    const outside = mock();
    document.addEventListener("keydown", outside);
    const { sent } = setUp({ start: "tools", settle: 5000 });
    field().focus();
    await userEvent.keyboard("{Escape}");
    expect(field().value).toBe("");
    expect(sent.mock.calls.flat()).toEqual([""]);
    expect(outside).not.toHaveBeenCalled();
    expectFocus(field());
    await userEvent.keyboard("{Escape}");
    expectFocus(document.body);
    document.removeEventListener("keydown", outside);
  });

  test("the clear button empties it and keeps the focus in it", async () => {
    const { sent } = setUp({ start: "tools" });
    await userEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(sent.mock.calls.flat()).toEqual([""]);
    expect(screen.queryByRole("button", { name: "Clear search" })).toBeNull();
    expectFocus(field());
  });

  test("leaves keys alone while a character is being composed", () => {
    const onEnter = mock();
    const { sent } = setUp({ start: "かな", onEnter });
    fireEvent.keyDown(field(), { key: "Enter", isComposing: true });
    fireEvent.keyDown(field(), { key: "Escape", isComposing: true });
    fireEvent.keyDown(field(), { key: "Enter", keyCode: 229 });
    expect(onEnter).not.toHaveBeenCalled();
    expect(sent).not.toHaveBeenCalled();
  });

  test("the app can keep a key for itself", async () => {
    const onEnter = mock();
    setUp({
      onEnter,
      onKeyDown: (event) => event.key === "Enter" && event.preventDefault(),
    });
    await userEvent.type(field(), "a{Enter}");
    expect(onEnter).not.toHaveBeenCalled();
  });

  test("its key focuses it from the page and selects the text", async () => {
    setUp({ start: "tools", shortcut: "/" });
    await userEvent.keyboard("/");
    expectFocus(field());
    expect(field().value.slice(field().selectionStart ?? 0, field().selectionEnd ?? 0)).toBe(
      "tools",
    );
  });

  test("says when a search is running", () => {
    setUp({ busy: true });
    expect(field().getAttribute("aria-busy")).toBe("true");
  });
});

describe("answers that come late and out of order", () => {
  /** An app that gives values back only when the test says so. */
  function late(onKeyDown?: (event: KeyboardEvent) => void) {
    const sent = mock((_: string) => {});
    let set: (value: string) => void = () => {};
    function App() {
      const [value, setValue] = useState("");
      set = setValue;
      return (
        <SearchField label="Search items" value={value} onChange={sent} onKeyDown={onKeyDown} />
      );
    }
    show(<App />);
    return { sent, set: (value: string) => act(() => set(value)) };
  }

  test("an older answer never takes back what was typed, and the app hears the newest again", async () => {
    const { sent, set } = late();
    await userEvent.type(field(), "abc");
    set("abc");
    expect(field().value).toBe("abc");
    set("ab");
    expect(field().value).toBe("abc");
    await wait(10);
    expect(sent.mock.calls.at(-1)).toEqual(["abc"]);
    set("abc");
    expect(field().value).toBe("abc");
  });

  test("moving the caret changes nothing about that", async () => {
    for (const key of ["ArrowLeft", "ArrowRight", "Home", "End", "ArrowUp", "Enter"]) {
      const { sent, set } = late();
      await userEvent.type(field(), "abc");
      set("abc");
      await userEvent.keyboard(`{${key}}`);
      set("ab");
      expect([key, field().value]).toEqual([key, "abc"]);
      await wait(10);
      expect(sent.mock.calls.at(-1)).toEqual(["abc"]);
      cleanup();
    }
  });

  test("an older text that the app brings back with a key it keeps for itself shows", async () => {
    const { set } = late((event) => {
      if (event.key === "ArrowUp") event.preventDefault();
    });
    await userEvent.type(field(), "abc");
    set("abc");
    await userEvent.keyboard("{ArrowUp}");
    set("ab");
    expect(field().value).toBe("ab");
  });

  test("and so is one that comes after the reader has left", async () => {
    const { set } = late();
    await userEvent.type(field(), "abc");
    set("abc");
    act(() => field().blur());
    set("ab");
    expect(field().value).toBe("ab");
  });
});
