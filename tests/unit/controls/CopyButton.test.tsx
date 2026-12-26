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
