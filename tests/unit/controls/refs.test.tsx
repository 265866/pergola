import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, render, screen } from "@testing-library/react";
import { type ReactElement, StrictMode } from "react";
import { Button, IconButton, LinkButton, Menu, TextField } from "../../../index";
import { expectFocus } from "../../render";

afterEach(cleanup);

describe("a ref of the app", () => {
  for (const [name, draw] of [
    ["TextField", (ref) => <TextField ref={ref} value="" onValueChange={() => {}} />],
    [
      "Menu",
      (ref) => (
        <Menu
          label="Actions"
          items={[]}
          trigger={
            <button type="button" ref={ref}>
              Actions
            </button>
          }
        />
      ),
    ],
    ["Button", (ref) => <Button ref={ref}>Save</Button>],
  ] as [string, (ref: (element: HTMLElement | null) => () => void) => ReactElement][]) {
    test(`that gives back a clean-up has it run once, in ${name}`, () => {
      let live = 0;
      const seen: (HTMLElement | null)[] = [];
      const ref = (element: HTMLElement | null) => {
        live += 1;
        seen.push(element);
        return () => {
          live -= 1;
        };
      };
      const { unmount } = render(<StrictMode>{draw(ref)}</StrictMode>);
      expect(live).toBe(1);
      unmount();
      expect(live).toBe(0);
      expect(seen).not.toContain(null);
    });
  }

  test("without one still gets null at the end", () => {
    const seen: (HTMLElement | null)[] = [];
    const ref = (element: HTMLElement | null) => void seen.push(element);
    const { unmount } = render(<TextField ref={ref} value="" onValueChange={() => {}} />);
    unmount();
    expect(seen.map((element) => element?.tagName ?? null)).toEqual(["INPUT", null]);
  });
});

describe("focus stays on a control that becomes blocked", () => {
  const name = { name: /^Save/ };
  for (const [what, draw] of [
    ["a button that gains a reason", (why) => <Button disabledReason={why}>Save</Button>],
    [
      "a link button",
      (why) => (
        <LinkButton href="#a" disabledReason={why}>
          {"Save"}
        </LinkButton>
      ),
    ],
    [
      "an icon link",
      (why) => <IconButton href="#a" label="Save" icon="x" disabled={Boolean(why)} />,
    ],
  ] as [string, (why: string | undefined) => ReactElement][]) {
    test(what, () => {
      const { rerender } = render(draw(undefined));
      const first = screen.queryByRole("button", name) ?? screen.getByRole("link", name);
      first.focus();
      rerender(draw("Out of stock"));
      expectFocus(screen.getByRole("button", name));
      rerender(draw(undefined));
      expectFocus(screen.queryByRole("button", name) ?? screen.getByRole("link", name));
      // It never takes focus that was somewhere else.
      (document.activeElement as HTMLElement).blur();
      rerender(draw("Out of stock"));
      expect(document.activeElement).toBe(document.body);
    });
  }
});
