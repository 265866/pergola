import { describe, expect, mock, test } from "bun:test";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { Keys, ShortcutSheet } from "../../../index";
import { expectFocus, show } from "../../render";

const keysOf = (container: Element) =>
  [...container.querySelectorAll("kbd")].map((key) => key.textContent);

describe("ShortcutSheet", () => {
  test("lists shortcuts under their headings", async () => {
    const onClose = mock();
    show(
      <ShortcutSheet
        open
        onClose={onClose}
        note="Not while typing."
        shortcuts={[
          { keys: "/", label: "Search", group: "Page" },
          { keys: "g o", label: "Go to Overview", group: "Go to" },
          { keys: ["j", "ArrowDown"], label: "Next row", group: "Page" },
        ]}
      />,
    );
    const dialog = screen.getByRole("dialog", { name: "Keyboard shortcuts" });
    await waitFor(() => expectFocus(dialog));
    expect(screen.getAllByRole("heading", { level: 3 }).map((one) => one.textContent)).toEqual([
      "Page",
      "Go to",
    ]);
    expect(dialog.textContent).toContain("Next rowj or ↓");
    expect(dialog.textContent).toContain("Not while typing.");
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test("draws combinations, pairs and a plus", () => {
    const { container, rerender } = show(<Keys keys="Mod+k" />);
    expect(keysOf(container)).toEqual(["Ctrl", "K"]);
    rerender(<Keys keys="g o" />);
    expect(keysOf(container)).toEqual(["g", "o"]);
    expect(container.textContent).toBe("g then o");
    rerender(<Keys keys="Mod++" />);
    expect(keysOf(container)).toEqual(["Ctrl", "+"]);
  });

  test("uses Command on a Mac, and a server's page matches before that", () => {
    const real = Object.getOwnPropertyDescriptor(navigator, "platform");
    Object.defineProperty(navigator, "platform", { value: "MacIntel", configurable: true });
    try {
      expect(renderToString(<Keys keys="Mod+k" />)).toContain("Ctrl");
      const { container } = show(<Keys keys="Mod+k" />);
      expect(keysOf(container)).toEqual(["⌘", "K"]);
    } finally {
      if (real) Object.defineProperty(navigator, "platform", real);
      else Reflect.deleteProperty(navigator, "platform");
    }
  });
});
