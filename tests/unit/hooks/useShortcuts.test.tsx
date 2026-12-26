import { afterEach, describe, expect, mock, test } from "bun:test";
import { act, render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode, useEffect, useState } from "react";
import { renderToString } from "react-dom/server";
import {
  Combobox,
  openLayer,
  Select,
  type Shortcut,
  useLayer,
  useShortcutList,
  useShortcuts,
} from "../../../index";

interface Press extends KeyboardEventInit {
  on?: Element | null;
  /** The event's own clock, in milliseconds. */
  at?: number;
  altGraph?: boolean;
}

/** Presses a key and says whether the page stopped it. */
function press(key: string, { on, at, altGraph = false, ...init }: Press = {}): boolean {
  const code = /^[a-z]$/i.test(key) ? `Key${key.toUpperCase()}` : key;
  const event = new KeyboardEvent("keydown", {
    key,
    code,
    bubbles: true,
    cancelable: true,
    composed: true,
    ...init,
  });
  if (at !== undefined) Object.defineProperty(event, "timeStamp", { value: at });
  if (altGraph) {
    Object.defineProperty(event, "getModifierState", { value: (it: string) => it === "AltGraph" });
  }
  act(() => {
    (on ?? document.body).dispatchEvent(event);
  });
  return event.defaultPrevented;
}

const release = (key: string) =>
  window.dispatchEvent(new KeyboardEvent("keyup", { key, code: `Key${key.toUpperCase()}` }));

const shortcut = (keys: Shortcut["keys"], run: Shortcut["run"], rest: Partial<Shortcut> = {}) => ({
  keys,
  label: String(keys),
  run,
  ...rest,
});

function Keys({
  shortcuts,
  enabled,
  children,
}: {
  shortcuts: readonly Shortcut[];
  enabled?: boolean;
  children?: ReactNode;
}) {
  useShortcuts(shortcuts, enabled);
  return children;
}

const platform = navigator.platform;
const setPlatform = (value: string) =>
  Object.defineProperty(navigator, "platform", { value, configurable: true });
afterEach(() => setPlatform(platform));

describe("one key", () => {
  test("runs, and is stopped", () => {
    const run = mock();
    render(<Keys shortcuts={[shortcut("j", run)]} />);
    expect(press("j")).toBe(true);
    expect(press("x")).toBe(false);
    expect(run).toHaveBeenCalledTimes(1);
  });

  test("returning false leaves the key to the browser", () => {
    render(<Keys shortcuts={[shortcut("/", () => false)]} />);
    expect(press("/")).toBe(false);
  });

  test("a letter ignores Control, Command, Alt and Shift, and allows Caps Lock", () => {
    const run = mock();
    render(<Keys shortcuts={[shortcut("j", run)]} />);
    for (const held of ["ctrlKey", "metaKey", "altKey", "shiftKey"]) press("j", { [held]: true });
    expect(run).not.toHaveBeenCalled();
    press("J");
    expect(run).toHaveBeenCalledTimes(1);
  });

  test("a capital needs Shift", () => {
    const run = mock();
    render(<Keys shortcuts={[shortcut("G", run)]} />);
    press("g");
    press("G");
    expect(run).not.toHaveBeenCalled();
    press("G", { shiftKey: true });
    press("g", { shiftKey: true });
    expect(run).toHaveBeenCalledTimes(2);
  });

  test("a symbol matches however the keyboard types it", () => {
    const run = mock();
    render(<Keys shortcuts={[shortcut(["?", "[", "1"], run)]} />);
    press("?", { shiftKey: true });
    press("?");
    press("[", { ctrlKey: true, altKey: true, altGraph: true });
    press("1", { shiftKey: true, code: "Digit1" });
    expect(run).toHaveBeenCalledTimes(4);
    press("[", { ctrlKey: true });
    expect(run).toHaveBeenCalledTimes(4);
    setPlatform("MacIntel");
    press("[", { altKey: true });
    expect(run).toHaveBeenCalledTimes(5);
  });

  test("a letter works by its place on a keyboard for another script", () => {
    const run = mock();
    render(<Keys shortcuts={[shortcut("j", run)]} />);
    press("о", { code: "KeyJ" });
    expect(run).toHaveBeenCalledTimes(1);
  });

  test("named keys, and the space bar", () => {
    const run = mock();
    render(<Keys shortcuts={[shortcut(["Escape", "ArrowDown", "Space", "+"], run)]} />);
    for (const key of ["Escape", "ArrowDown", " ", "+"]) press(key);
    expect(run).toHaveBeenCalledTimes(4);
    press("ArrowDown", { shiftKey: true });
    expect(run).toHaveBeenCalledTimes(4);
  });

  test("a key held down acts once, unless it moves through rows", () => {
    const row = mock();
    const once = mock();
    render(
      <Keys shortcuts={[shortcut(["j", "k", "ArrowDown"], row), shortcut(["y", "Mod+k"], once)]} />,
    );
    for (const key of ["j", "k", "ArrowDown"]) {
      press(key);
      press(key, { repeat: true });
    }
    expect(row).toHaveBeenCalledTimes(6);
    press("y");
    press("y", { repeat: true });
    expect(once).toHaveBeenCalledTimes(1);
  });

  test("a held key that moved focus into a field does not type there", () => {
    render(
      <>
        <Keys shortcuts={[shortcut("s", () => document.querySelector("input")?.focus())]} />
        <input />
      </>,
    );
    const input = document.querySelector("input");
    press("s");
    expect(press("s", { repeat: true, on: input })).toBe(true);
    release("s");
    expect(press("s", { on: input })).toBe(false);
    expect(press("s", { repeat: true, on: input })).toBe(false);
  });
});

describe("combinations", () => {
  test("Mod is Control, or Command on a Mac", () => {
    const run = mock();
    render(<Keys shortcuts={[shortcut("Mod+k", run)]} />);
    press("k", { metaKey: true });
    press("k", { ctrlKey: true, shiftKey: true });
    press("k", { ctrlKey: true, altKey: true });
    expect(run).not.toHaveBeenCalled();
    press("k", { ctrlKey: true });
    expect(run).toHaveBeenCalledTimes(1);
    setPlatform("MacIntel");
    press("k", { ctrlKey: true });
    expect(run).toHaveBeenCalledTimes(1);
    press("k", { metaKey: true });
    expect(run).toHaveBeenCalledTimes(2);
  });

  test("other keys to hold, and Option on a Mac, which changes the letter", () => {
    const run = mock();
    render(<Keys shortcuts={[shortcut(["Shift+Enter", "Alt+n", "Mod++"], run)]} />);
    press("Enter", { shiftKey: true });
    press("Dead", { code: "KeyN", altKey: true });
    press("+", { ctrlKey: true, shiftKey: true });
    expect(run).toHaveBeenCalledTimes(3);
  });

  test("a shortcut that cannot be read is an error at once", () => {
    const error = console.error;
    console.error = () => {};
    try {
      for (const keys of ["Hyper+k", "a b c", ""]) {
        expect(() => render(<Keys shortcuts={[shortcut(keys, () => {})]} />)).toThrow(/pergola/);
      }
    } finally {
      console.error = error;
    }
  });
});

describe("two keys in a row", () => {
  const setup = () => {
    const pair = mock();
    const single = mock();
    render(<Keys shortcuts={[shortcut("g o", pair), shortcut("o", single)]} />);
    return { pair, single };
  };

  test("run together, and not as the second key alone", () => {
    const { pair, single } = setup();
    expect(press("g", { at: 1000 })).toBe(true);
    expect(press("o", { at: 1900 })).toBe(true);
    expect(pair).toHaveBeenCalledTimes(1);
    expect(single).not.toHaveBeenCalled();
    press("o", { at: 2000 });
    expect(pair).toHaveBeenCalledTimes(1);
    expect(single).toHaveBeenCalledTimes(1);
  });

  test("after more than a second they are two keys", () => {
    const { pair, single } = setup();
    press("g", { at: 1000 });
    press("o", { at: 2001 });
    expect(pair).not.toHaveBeenCalled();
    expect(single).toHaveBeenCalledTimes(1);
  });

  test("another key in between starts again, and Shift alone does not", () => {
    const { pair } = setup();
    press("g", { at: 0 });
    press("x", { at: 10 });
    press("o", { at: 20 });
    expect(pair).not.toHaveBeenCalled();
    press("g", { at: 100 });
    press("Shift", { at: 110, shiftKey: true });
    press("o", { at: 120 });
    expect(pair).toHaveBeenCalledTimes(1);
  });

  test("leaving the window forgets the first key", () => {
    const { pair } = setup();
    press("g", { at: 0 });
    window.dispatchEvent(new Event("blur"));
    press("o", { at: 10 });
    expect(pair).not.toHaveBeenCalled();
  });

  test("holding the first key does not finish a pair of the same key", () => {
    const run = mock();
    render(<Keys shortcuts={[shortcut("g g", run)]} />);
    press("g", { at: 0 });
    press("g", { at: 10, repeat: true });
    expect(run).not.toHaveBeenCalled();
    press("g", { at: 20 });
    expect(run).toHaveBeenCalledTimes(1);
  });
});

describe("when it stays quiet", () => {
  test("in anything that takes text, unless asked", () => {
    const run = mock();
    const always = mock();
    const { container } = render(
      <>
        <Keys shortcuts={[shortcut("j", run), shortcut("Mod+s", always, { whileTyping: true })]} />
        <input data-text />
        <input data-text type="date" />
        <textarea data-text />
        <select data-text />
        <div data-text contentEditable suppressContentEditableWarning>
          <b data-text>rich</b>
        </div>
        {/* biome-ignore lint/a11y/useSemanticElements: an editor's own element is what is tested. */}
        <div data-text role="textbox" tabIndex={0} />
        <button data-text type="button" role="combobox" aria-expanded="false" aria-controls="x" />
        <input data-other type="checkbox" />
        <button data-other type="button" />
      </>,
    );
    const texts = container.querySelectorAll("[data-text]");
    for (const on of texts) press("j", { on });
    expect(run).not.toHaveBeenCalled();
    for (const on of texts) press("s", { on, ctrlKey: true });
    expect(always).toHaveBeenCalledTimes(texts.length);
    for (const on of container.querySelectorAll("[data-other]")) press("j", { on });
    expect(run).toHaveBeenCalledTimes(2);
  });

  test("not after a choice in a Combobox, whose button takes no text, but on a Select, whose button does", async () => {
    const run = mock();
    const options = ["One", "Two"].map((label) => ({ value: label, label }));
    render(
      <>
        <Keys shortcuts={[shortcut("j", run)]} />
        <Combobox label="Fruit" value={null} onChange={() => {}} options={options} />
        <Select label="Size" native="never" value={null} onChange={() => {}} options={options} />
      </>,
    );
    const [fruit, size] = screen.getAllByRole("combobox");
    await userEvent.click(fruit as HTMLElement);
    await userEvent.click(screen.getByRole("option", { name: "Two" }));
    expect(document.activeElement).toBe(fruit as HTMLElement);
    press("j", { on: fruit ?? null });
    expect(run).toHaveBeenCalledTimes(1);
    press("j", { on: size ?? null });
    expect(run).toHaveBeenCalledTimes(1);
  });

  test("while a character is being composed, or once something else took the key", () => {
    const run = mock();
    const { container } = render(
      <>
        <Keys shortcuts={[shortcut(["j", "x"], run, { whileTyping: true })]} />
        <button type="button" onKeyDown={(event) => event.key === "x" && event.preventDefault()} />
      </>,
    );
    press("j", { isComposing: true });
    press("j", { keyCode: 229 });
    press("x", { on: container.querySelector("button") });
    expect(run).not.toHaveBeenCalled();
  });

  test("inside an element that owns its keys, whatever a shortcut says", () => {
    const run = mock();
    const { container } = render(
      <>
        <Keys shortcuts={[shortcut("j", run, { whileTyping: true, whileLayerOpen: true })]} />
        <div data-pg-keys="own">
          <button type="button" />
        </div>
      </>,
    );
    press("j", { on: container.querySelector("button") });
    expect(run).not.toHaveBeenCalled();
  });

  test("on a control that needs the key itself", () => {
    const run = mock();
    const { container } = render(
      <>
        <Keys shortcuts={[shortcut(["Enter", "Space", "ArrowDown", "Mod+Enter"], run)]} />
        <a href="/x">Go</a>
        <button type="button">Press</button>
        <input type="range" />
      </>,
    );
    const on = (selector: string) => ({ on: container.querySelector(selector) });
    press("Enter", on("a"));
    press(" ", on("button"));
    press("ArrowDown", on("input"));
    expect(run).not.toHaveBeenCalled();
    press("ArrowDown", on("button"));
    press("Enter", { ...on("button"), ctrlKey: true });
    press("Enter");
    expect(run).toHaveBeenCalledTimes(3);
  });

  test("under a dialog, unless asked", () => {
    const page = mock();
    const dialog = mock();
    render(
      <Keys shortcuts={[shortcut("j", page), shortcut("y", dialog, { whileLayerOpen: true })]} />,
    );
    const close = openLayer();
    press("j");
    press("y");
    close();
    expect(page).not.toHaveBeenCalled();
    expect(dialog).toHaveBeenCalledTimes(1);
    press("j");
    expect(page).toHaveBeenCalledTimes(1);
  });

  test("the Escape that closes a dialog does not also act on the page", () => {
    const page = mock();
    function Dialog() {
      const [open, setOpen] = useState(true);
      useLayer(open);
      useEffect(() => {
        const close = (event: KeyboardEvent) => {
          if (event.key === "Escape") act(() => setOpen(false));
        };
        document.addEventListener("keydown", close);
        return () => document.removeEventListener("keydown", close);
      }, []);
      return open ? <p>Open</p> : null;
    }
    render(
      <>
        <Keys shortcuts={[shortcut("Escape", page)]} />
        <Dialog />
      </>,
    );
    press("Escape");
    expect(document.body.textContent).toBe("");
    expect(page).not.toHaveBeenCalled();
    press("Escape");
    expect(page).toHaveBeenCalledTimes(1);
  });

  test("while disabled, and after it is gone", () => {
    const run = mock();
    const { rerender, unmount } = render(<Keys shortcuts={[shortcut("j", run)]} enabled={false} />);
    press("j");
    expect(run).not.toHaveBeenCalled();
    rerender(<Keys shortcuts={[shortcut("j", run)]} />);
    press("j");
    unmount();
    expect(press("j")).toBe(false);
    expect(run).toHaveBeenCalledTimes(1);
  });
});

describe("several parts", () => {
  test("the newest function runs", () => {
    const old = mock();
    const fresh = mock();
    const { rerender } = render(<Keys shortcuts={[shortcut("j", old)]} />);
    rerender(<Keys shortcuts={[shortcut("j", fresh)]} />);
    press("j");
    expect(old).not.toHaveBeenCalled();
    expect(fresh).toHaveBeenCalledTimes(1);
  });

  test("a page beats the shell around it, also when both appear at once", () => {
    const shell = mock();
    const page = mock();
    const { rerender } = render(
      <Keys shortcuts={[shortcut("j", shell)]}>
        <Keys shortcuts={[shortcut("j", page)]} />
      </Keys>,
    );
    press("j");
    expect([shell.mock.calls.length, page.mock.calls.length]).toEqual([0, 1]);
    rerender(<Keys shortcuts={[shortcut("j", shell)]} />);
    press("j");
    expect([shell.mock.calls.length, page.mock.calls.length]).toEqual([1, 1]);
  });

  test("the list follows what is active, in order, without the ones that lost their key", () => {
    const { result } = renderHook(() => useShortcutList());
    expect(result.current).toEqual([]);
    const run = mock();
    const shell = [shortcut(["j", "ArrowDown"], run), shortcut("y", run, { label: "Shell's" })];
    const { rerender, unmount } = render(
      <Keys shortcuts={shell}>
        <Keys shortcuts={[shortcut("y", run, { label: "Page's" })]} />
      </Keys>,
    );
    expect(result.current.map(({ label }) => label)).toEqual(["j,ArrowDown", "Page's"]);
    rerender(<Keys shortcuts={shell} />);
    expect(result.current.map(({ label }) => label)).toEqual(["j,ArrowDown", "Shell's"]);
    unmount();
    expect(result.current).toEqual([]);
  });

  test("a part may list and add shortcuts without drawing forever", () => {
    let draws = 0;
    const run = mock();
    function Both({ count }: { count: number }) {
      draws += 1;
      useShortcuts([shortcut("j", () => run(count))]);
      const list = useShortcutList();
      return <p>{list.map(({ label }) => label).join()}</p>;
    }
    const { container, rerender } = render(<Both count={1} />);
    expect(container.textContent).toBe("j");
    const settled = draws;
    rerender(<Both count={2} />);
    expect(draws).toBe(settled + 1);
    press("j");
    expect(run).toHaveBeenLastCalledWith(2);
  });

  test("on a server the list is empty", () => {
    function Sheet() {
      useShortcuts([shortcut("j", () => {})]);
      return <p>{useShortcutList().length}</p>;
    }
    expect(renderToString(<Sheet />)).toBe("<p>0</p>");
  });
});
