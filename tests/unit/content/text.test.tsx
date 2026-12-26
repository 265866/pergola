import { describe, expect, mock, test } from "bun:test";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Button, CodeBlock, CodeSpans, CodeText, Collapsible } from "../../../index";
import { show } from "../../render";

const ID = "0xAbC  def—1234567890123456789012345678901234567890";

describe("CodeText", () => {
  test("holds the text exactly, whatever the overflow", () => {
    for (const overflow of ["wrap", "nowrap", "middle"] as const) {
      const { container, unmount } = show(<CodeText overflow={overflow}>{ID}</CodeText>);
      expect(container.textContent).toBe(ID);
      unmount();
    }
  });

  test("only a cut text has a tooltip, and it is whole", () => {
    const view = show(<CodeText overflow="middle">{ID}</CodeText>);
    expect(document.querySelector("code")?.getAttribute("title")).toBe(ID);
    view.rerender(<CodeText>{ID}</CodeText>);
    expect(document.querySelector("code")?.getAttribute("title")).toBeNull();
  });

  test("splits no letter, and leaves short text and markup whole", () => {
    const view = show(<CodeText overflow="middle">🙂🙂🙂</CodeText>);
    expect([...document.querySelectorAll("code > span")].map((half) => half.textContent)).toEqual([
      "🙂🙂",
      "🙂",
    ]);
    view.rerender(
      <CodeText overflow="middle">
        <b>bold</b>
      </CodeText>,
    );
    expect(screen.getByText("bold")).toBeTruthy();
  });
});

describe("CodeBlock", () => {
  test("keeps spaces and line ends", () => {
    const code = "a:\n    b:  1\n\n\tc\n";
    show(<CodeBlock code={code} copy={false} />);
    expect(document.querySelector("pre")?.textContent).toBe(code);
  });

  test("hides secrets everywhere in the page", () => {
    show(<CodeBlock code="token = s3cret" redact={(code) => code.replace("s3cret", "hidden")} />);
    expect(document.querySelector("pre")?.textContent).toBe("token = hidden");
    expect(document.body.innerHTML).not.toContain("s3cret");
  });
});

describe("CodeSpans", () => {
  test("reads backticks and nothing else", () => {
    const { container } = show(<CodeSpans text="Set `port` to <b>1</b>, *not* ` alone" />);
    expect(document.querySelector("code")?.textContent).toBe("port");
    expect(document.querySelectorAll("code")).toHaveLength(1);
    expect(container.textContent).toBe("Set port to <b>1</b>, *not* ` alone");
  });
});

describe("Collapsible", () => {
  test("closed content is not in the page, and actions are not in the toggle", async () => {
    show(
      <Collapsible summary="Older copies" actions={<Button>Remove</Button>}>
        inside
      </Collapsible>,
    );
    const toggle = screen.getByRole("button", { name: "Older copies" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText("inside")).toBeNull();
    expect(toggle.contains(screen.getByRole("button", { name: "Remove" }))).toBe(false);
    await userEvent.click(toggle);
    const body = document.getElementById(toggle.getAttribute("aria-controls") ?? "");
    expect(body?.textContent).toBe("inside");
  });

  test("a half-typed form survives when asked to", async () => {
    show(
      <Collapsible summary="Form" keepMounted defaultOpen>
        <input aria-label="Name" />
      </Collapsible>,
    );
    const field = screen.getByRole<HTMLInputElement>("textbox", { name: "Name" });
    await userEvent.type(field, "half");
    await userEvent.click(screen.getByRole("button", { name: "Form" }));
    expect(screen.queryByRole("textbox")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Form" }));
    expect(screen.getByRole<HTMLInputElement>("textbox").value).toBe("half");
  });

  test("the app may hold the state", async () => {
    const onOpenChange = mock();
    show(
      <Collapsible summary="Held" open={false} onOpenChange={onOpenChange}>
        inside
      </Collapsible>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Held" }));
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(screen.queryByText("inside")).toBeNull();
  });
});
