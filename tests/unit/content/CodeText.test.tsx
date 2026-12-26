import { describe, expect, test } from "bun:test";
import { screen } from "@testing-library/react";
import { CodeBlock, CodeSpans, CodeText } from "../../../index";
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
