import { afterEach, describe, expect, mock, test } from "bun:test";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { CopyButton, type CopyButtonProps, type CopySource } from "../../../index";
import { CopyControl, type CopyControlProps } from "../../../src/controls/CopyButton";
import { expectFocus, show } from "../../render";
import { expectGone } from "./gone";

/** The button with a clipboard that works or does not, and that remembers what it was given. */
function Copy({
  works,
  given,
  ...rest
}: Partial<CopyControlProps> & { works: boolean; given?: (source: CopySource) => void }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const copy = async (source: CopySource) => {
    given?.(source);
    setState(works ? "copied" : "failed");
    return works;
  };
  return <CopyControl value="0xAbC" label="Copy address" {...rest} clipboard={{ state, copy }} />;
}
const button = () => screen.getByRole("button", { name: /Copy address|Copied/ });
const news = () => screen.getByRole("status").textContent ?? "";

describe("CopyButton", () => {
  test("copies exactly its value, and says so each time", async () => {
    const given = mock();
    const onCopied = mock();
    show(<Copy works given={given} onCopied={onCopied} />);
    expect(news()).toBe("");
    await userEvent.click(button());
    expect(given).toHaveBeenCalledWith("0xAbC");
    const first = news();
    expect(first.trim()).toBe("Copied");
    await userEvent.click(button());
    expect(news().trim()).toBe("Copied");
    expect(news()).not.toBe(first);
    expect(onCopied).toHaveBeenCalledTimes(2);
  });

  test("blocked, it shows the whole value and never says Copied", async () => {
    show(<Copy works={false} showLabel />);
    await userEvent.click(button());
    const field = await screen.findByRole<HTMLTextAreaElement>("textbox", { name: "Copy address" });
    expect(field.value).toBe("0xAbC");
    expect(document.body.textContent).not.toContain("Copied");
    await waitFor(() => expectFocus(field));
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expectGone(screen.queryByRole("textbox")));
    expectFocus(button());
  });

  test("shows a value that has to be fetched first", async () => {
    show(<Copy works={false} value={async () => "fetched"} />);
    await userEvent.click(button());
    expect((await screen.findByRole<HTMLTextAreaElement>("textbox")).value).toBe("fetched");
  });

  test("leaves a failure to the app when it asks for it", async () => {
    const onFailed = mock();
    show(<Copy works={false} onFailed={onFailed} />);
    await userEvent.click(button());
    expect(onFailed).toHaveBeenCalledTimes(1);
    expectGone(screen.queryByRole("dialog"));
  });

  test("blocked by the app, it copies nothing and says why", async () => {
    const given = mock();
    show(<Copy works given={given} disabledReason="It was shown once." />);
    await userEvent.click(button());
    expect(given).not.toHaveBeenCalled();
    expect(screen.getByText("It was shown once.")).toBeTruthy();
  });
});

describe("a value that changes", () => {
  /** A clipboard that answers when the test says so. */
  function slowClipboard() {
    const held: string[] = [];
    let end: (works: boolean) => void = () => {};
    const writeText = (text: string) =>
      new Promise<void>((resolve, reject) => {
        end = (works) => {
          if (works) held.push(text);
          (works ? resolve : reject)();
        };
      });
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    return { held, answer: (works: boolean) => act(async () => end(works)) };
  }
  afterEach(() => void Reflect.deleteProperty(navigator, "clipboard"));
  const key = (value: CopySource, more: Partial<CopyButtonProps> = {}) => (
    <CopyButton label="Copy key" showLabel value={value} {...more} />
  );
  const says = () => [
    document.querySelector<HTMLElement>(".pg-copy")?.dataset.state,
    document.querySelector(".pg-copy-label")?.textContent,
    news().trim(),
  ];
  const IDLE = ["idle", "Copy key", ""];
  const COPIED = ["copied", "Copied", "Copied"];

  test("is not called copied because the one before it was", async () => {
    const clipboard = slowClipboard();
    const view = show(key("first"));
    await userEvent.click(screen.getByRole("button"));
    await clipboard.answer(true);
    expect(says()).toEqual(COPIED);
    view.rerender(key("second"));
    expect(says()).toEqual(IDLE);
    expect(clipboard.held).toEqual(["first"]);
    await userEvent.click(screen.getByRole("button"));
    await clipboard.answer(true);
    expect(says()).toEqual(COPIED);
    expect(clipboard.held).toEqual(["first", "second"]);
  });

  test("hears nothing of a slow copy of the one before it", async () => {
    for (const works of [true, false]) {
      const clipboard = slowClipboard();
      const [onCopied, onFailed] = [mock(), mock()];
      const view = show(key("first", { onCopied, onFailed }));
      await userEvent.click(screen.getByRole("button"));
      view.rerender(key("second", { onCopied, onFailed }));
      await clipboard.answer(works);
      expect(says()).toEqual(IDLE);
      expect([onCopied, onFailed].map((one) => one.mock.calls.length)).toEqual([0, 0]);
      view.unmount();
    }
  });

  test("is not shown to be copied by hand in the place of the one before it", async () => {
    const clipboard = slowClipboard();
    const view = show(key("first"));
    await userEvent.click(screen.getByRole("button"));
    await clipboard.answer(false);
    expect((await screen.findByRole<HTMLTextAreaElement>("textbox")).value).toBe("first");
    view.rerender(key("second"));
    await waitFor(() => expectGone(screen.queryByRole("textbox")));
  });

  test("may be made anew by a function each time it is drawn", async () => {
    const clipboard = slowClipboard();
    const view = show(key(() => "made"));
    await userEvent.click(screen.getByRole("button"));
    await clipboard.answer(true);
    view.rerender(key(() => "made"));
    expect(says()).toEqual(COPIED);
    view.rerender(key("second"));
    expect(says()).toEqual(IDLE);
  });
});

describe("one clipboard for the whole page", () => {
  /** A clipboard whose writes are answered one by one, in any order, and what it holds. */
  function clipboardOf(copyEvent = false) {
    const page = {
      holds: "",
      writes: [] as { text: string; end: (works: boolean) => Promise<void> }[],
    };
    const wait = (text: string) =>
      new Promise<void>((resolve, reject) => {
        const end = (works: boolean) =>
          act(async () => {
            if (works) page.holds = text;
            (works ? resolve : reject)();
          });
        page.writes.push({ text, end });
      });
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: wait },
      configurable: true,
    });
    Object.defineProperty(document, "execCommand", {
      configurable: true,
      value: () => {
        if (!copyEvent) return false;
        const setData = (_: string, text: string) => {
          page.holds = text;
        };
        const event = Object.assign(new Event("copy"), { clipboardData: { setData } });
        window.dispatchEvent(event);
        return true;
      },
    });
    return page;
  }
  afterEach(() => {
    Reflect.deleteProperty(navigator, "clipboard");
    Reflect.deleteProperty(document, "execCommand");
  });
  const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));
  const state = (name: string) =>
    document.querySelector<HTMLElement>(`[data-for="${name}"] .pg-copy`)?.dataset.state;
  /** A text that comes when the test says so. */
  function later() {
    let come: (text: string) => void = () => {};
    const made = mock(
      () =>
        new Promise<string>((resolve) => {
          come = resolve;
        }),
    );
    return { made, come: (text: string) => act(async () => come(text)) };
  }
  const Two = ({
    one,
    two,
    ...more
  }: { one: CopySource; two: CopySource } & Partial<CopyButtonProps>) => (
    <>
      <span data-for="One">
        <CopyButton label="One" value={one} {...more} />
      </span>
      <span data-for="Two">
        <CopyButton label="Two" value={two} />
      </span>
    </>
  );

  test("the newest press wins, and an older one that still waits writes and says nothing", async () => {
    const page = clipboardOf();
    const apple = later();
    const [onCopied, onFailed] = [mock(), mock()];
    show(<Two one={apple.made} two="Berry" onCopied={onCopied} onFailed={onFailed} />);
    await press("One");
    await press("Two");
    await page.writes[0]?.end(true);
    await apple.come("Apple");
    expect([page.holds, page.writes.length]).toEqual(["Berry", 1]);
    expect([state("One"), state("Two")]).toEqual(["idle", "copied"]);
    expect([onCopied, onFailed].map((one) => one.mock.calls.length)).toEqual([0, 0]);
  });

  test("an older one that is refused tries no other way after a newer one", async () => {
    const page = clipboardOf(true);
    show(<Two one="Apple" two="Berry" />);
    await press("One");
    await press("Two");
    await page.writes[1]?.end(true);
    await page.writes[0]?.end(false);
    expect(page.holds).toBe("Berry");
    expect([state("One"), state("Two")]).toEqual(["idle", "copied"]);
    expectGone(screen.queryByRole("dialog"));
  });

  test("only the last button that copied says so", async () => {
    const page = clipboardOf();
    show(<Two one="Apple" two="Berry" />);
    await press("One");
    await page.writes[0]?.end(true);
    expect(state("One")).toBe("copied");
    await press("Two");
    expect(state("One")).toBe("idle");
    await page.writes[1]?.end(true);
    expect([state("One"), state("Two")]).toEqual(["idle", "copied"]);
  });

  test("a button that has gone calls nobody", async () => {
    const page = clipboardOf();
    const onCopied = mock();
    const view = show(<CopyButton key="a" label="One" value="Apple" onCopied={onCopied} />);
    await press("One");
    view.rerender(<CopyButton key="b" label="One" value="Berry" onCopied={onCopied} />);
    await page.writes[0]?.end(true);
    expect(onCopied).not.toHaveBeenCalled();
  });

  test("a value is made once for a press, and that one is shown to be copied by hand", async () => {
    for (const isSlow of [false, true]) {
      const page = clipboardOf();
      let count = 0;
      const value = () => {
        count += 1;
        const text = `generation ${count}`;
        return isSlow ? Promise.resolve(text) : text;
      };
      const view = show(<CopyButton label="One" value={value as CopySource} />);
      await press("One");
      await page.writes[0]?.end(false);
      const field = await screen.findByRole<HTMLTextAreaElement>("textbox");
      expect([field.value, count]).toEqual(["generation 1", 1]);
      view.unmount();
    }
  });

  test("a value that cannot be made is not asked for a second time", async () => {
    clipboardOf();
    for (const value of [
      mock(() => {
        throw new Error("No.");
      }),
      mock(() => Promise.reject(new Error("No."))),
    ]) {
      const view = show(<CopyButton label="One" value={value} />);
      await press("One");
      expect(value).toHaveBeenCalledTimes(1);
      expectGone(screen.queryByRole("dialog"));
      view.unmount();
    }
  });

  test("a result ends with its press, also when the same value comes back", async () => {
    const page = clipboardOf();
    const onCopied = mock();
    const draw = (value: string) => (
      <span data-for="One">
        <CopyButton label="One" value={value} onCopied={onCopied} />
      </span>
    );
    const view = show(draw("Apple"));
    await press("One");
    await page.writes[0]?.end(true);
    expect(state("One")).toBe("copied");
    view.rerender(draw("Berry"));
    view.rerender(draw("Apple"));
    expect(state("One")).toBe("idle");
    onCopied.mockClear();
    await press("One");
    view.rerender(draw("Berry"));
    view.rerender(draw("Apple"));
    await page.writes[1]?.end(true);
    expect([state("One"), onCopied.mock.calls.length]).toEqual(["idle", 0]);
  });

  test("an old refusal opens no window over a newer success of the same value", async () => {
    const page = clipboardOf();
    show(<Two one="Apple" two="Berry" />);
    await press("One");
    await press("One");
    await page.writes[1]?.end(true);
    await page.writes[0]?.end(false);
    expect(state("One")).toBe("copied");
    expectGone(screen.queryByRole("dialog"));
  });
});
