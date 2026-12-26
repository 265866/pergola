import { describe, expect, mock, test } from "bun:test";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import type { CopySource } from "../../../index";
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
