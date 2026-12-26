import { describe, expect, mock, test } from "bun:test";
import { act, fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TextField, type TextFieldProps } from "../../../index";
import { show } from "../../render";

function Field({ start = "", ...rest }: { start?: string } & Partial<TextFieldProps>) {
  const [value, setValue] = useState(start);
  return <TextField aria-label="Name" {...rest} value={value} onValueChange={setValue} />;
}
const input = () => screen.getByLabelText<HTMLInputElement>("Name");

describe("TextField", () => {
  test("keeps text exactly as typed", async () => {
    const onValueChange = mock();
    show(<TextField aria-label="Name" value="" onValueChange={onValueChange} />);
    fireEvent.change(input(), { target: { value: "  0xAbC  " } });
    expect(onValueChange).toHaveBeenCalledWith("  0xAbC  ");
  });

  test("passes native attributes on, and its ref is the input", () => {
    const ref = createRef<HTMLInputElement>();
    show(<Field ref={ref} autoComplete="username" maxLength={12} inputMode="email" name="user" />);
    expect(ref.current === input()).toBe(true);
    expect(input().getAttribute("autocomplete")).toBe("username");
    expect(input().maxLength).toBe(12);
    expect(input().name).toBe("user");
  });

  test("a code is never corrected or capitalized", () => {
    show(<Field mono />);
    expect(input().getAttribute("spellcheck")).toBe("false");
    expect(input().getAttribute("autocapitalize")).toBe("none");
  });

  test("never writes a password into the page's HTML", async () => {
    show(<Field type="password" reveal start="not a secret" />);
    expect(input().value).toBe("not a secret");
    await userEvent.type(input(), " at all");
    const html = () => document.body.innerHTML;
    expect([input().value, html().includes("not a")]).toEqual(["not a secret at all", false]);
    await userEvent.click(screen.getByRole("button", { name: "Show" }));
    await userEvent.type(input(), "!");
    act(() => input().blur());
    expect([input().value, html().includes("not a")]).toEqual(["not a secret at all!", false]);
    expect(renderToStaticMarkup(<Field type="password" start="not a secret" />)).not.toContain(
      "not a",
    );
  });

  test("a password is still the app's to refuse, change and clear", async () => {
    const field = (value: string, onValueChange = (_: string) => {}) => (
      <TextField type="password" aria-label="Name" value={value} onValueChange={onValueChange} />
    );
    const { rerender } = show(field("abc"));
    const seen: string[] = [];
    rerender(field("abc", (next) => void seen.push(next)));
    await userEvent.type(input(), "d");
    expect([seen, input().value]).toEqual([["abcd"], "abc"]);
    rerender(field("other"));
    expect(input().value).toBe("other");
    rerender(field(""));
    expect(input().value).toBe("");
  });

  test("shows and hides a password without losing it", async () => {
    show(<Field type="password" reveal start="not a secret" />);
    expect(input().type).toBe("password");
    await userEvent.click(screen.getByRole("button", { name: "Show" }));
    expect(input().type).toBe("text");
    expect(input().value).toBe("not a secret");
    await userEvent.click(screen.getByRole("button", { name: "Hide" }));
    expect(input().type).toBe("password");
  });

  test.each([{ disabled: true }, { lockedReason: "Set by the server." }])(
    "%p cannot be typed in, and still takes focus",
    async (props) => {
      show(<Field start="main" {...props} />);
      await userEvent.type(input(), "x");
      expect(input().value).toBe("main");
      expect(input().getAttribute("aria-disabled")).toBe("true");
      input().focus();
      expect(document.activeElement === input()).toBe(true);
    },
  );

  test("ties the reason to the input, after what the app gave", () => {
    show(<Field lockedReason="Set by the server." aria-describedby="more" />);
    const reason = screen.getByText("Set by the server.");
    expect(input().getAttribute("aria-describedby")).toBe(`more ${reason.id}`);
  });

  test("offers the browser's suggestions", () => {
    show(<Field suggestions={["one", "two"]} />);
    const list = document.getElementById(input().getAttribute("list") ?? "");
    expect(list?.querySelectorAll("option").length).toBe(2);
  });
});
