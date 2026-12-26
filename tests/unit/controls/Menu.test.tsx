import { describe, expect, mock, test } from "bun:test";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Menu, type MenuEntry } from "../../../index";
import { expectFocus, show } from "../../render";
import { expectGone } from "./gone";

const openMenu = async (items: readonly MenuEntry[]) => {
  show(<Menu label="Actions" items={items} />);
  await userEvent.click(screen.getByRole("button", { name: "Actions" }));
  await screen.findByRole("menu");
};
const names = () => screen.getAllByRole("menuitem").map((item) => item.textContent);

describe("Menu", () => {
  test("puts what is destructive last, after a line", async () => {
    await openMenu([
      { id: "delete", label: "Delete", danger: true, onSelect: () => {} },
      { id: "copy", label: "Copy", onSelect: () => {} },
    ]);
    expect(names()).toEqual(["Copy", "Delete"]);
    expect(screen.getAllByRole("separator")).toHaveLength(1);
  });

  test("closes, gives focus back, and only then acts", async () => {
    let focused = "";
    const onSelect = mock(() => {
      focused = document.activeElement?.getAttribute("aria-label") ?? "";
    });
    await openMenu([{ id: "copy", label: "Copy", onSelect }]);
    await userEvent.click(screen.getByRole("menuitem", { name: "Copy" }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(focused).toBe("Actions");
    await waitFor(() => expectGone(screen.queryByRole("menu")));
    expectFocus(screen.getByRole("button", { name: "Actions" }));
  });

  test.each([{ disabledReason: "Already running" }, { busy: true }])(
    "%p does nothing and stays open",
    async (props) => {
      const onSelect = mock();
      await openMenu([{ id: "check", label: "Check now", onSelect, ...props }]);
      const item = screen.getByRole("menuitem", { name: "Check now" });
      await userEvent.click(item);
      expect(onSelect).not.toHaveBeenCalled();
      expect(item.getAttribute("aria-disabled")).toBe("true");
      expect(screen.getByRole("menu")).toBeTruthy();
      if (props.disabledReason) expect(screen.getByText(props.disabledReason)).toBeTruthy();
    },
  );

  test("links are real anchors, and a blocked one is not", async () => {
    await openMenu([
      { id: "in", label: "Settings", href: "/settings" },
      { id: "out", label: "The site", href: "https://example.com/", external: true },
      { id: "file", label: "The list", href: "/list.csv", download: "list.csv" },
      { id: "no", label: "History", href: "/history", disabledReason: "Nothing yet" },
    ]);
    const link = (name: string | RegExp) => screen.getByRole("menuitem", { name });
    expect(link("Settings").getAttribute("href")).toBe("/settings");
    expect(link(/The site/).getAttribute("target")).toBe("_blank");
    expect(link(/The site/).getAttribute("rel")).toContain("noopener");
    expect(link("The list").getAttribute("download")).toBe("list.csv");
    expect(link("History").hasAttribute("href")).toBe(false);
  });

  test("a choice shows which one is current and changes it", async () => {
    const onChange = mock();
    await openMenu([
      {
        kind: "choice",
        id: "sort",
        label: "Sort by",
        value: "name",
        onChange,
        options: [
          { value: "name", label: "Name" },
          { value: "size", label: "Size" },
        ],
      },
    ]);
    expect(screen.getByRole("menuitemradio", { checked: true }).textContent).toBe("Name");
    await userEvent.click(screen.getByRole("menuitemradio", { name: "Size" }));
    expect(onChange).toHaveBeenCalledWith("size");
  });

  test("headings name what is under them, and lines are never doubled", async () => {
    await openMenu([
      { kind: "separator", id: "s0" },
      { kind: "note", id: "who", content: "robin@example.com" },
      { kind: "separator", id: "s1" },
      { kind: "separator", id: "s2" },
      { kind: "heading", id: "h", label: "More" },
      { id: "a", label: "About", onSelect: () => {} },
      { kind: "separator", id: "s3" },
    ]);
    expect(screen.getByRole("group", { name: "More" }).textContent).toContain("About");
    expect(screen.getAllByRole("separator")).toHaveLength(1);
    expect(screen.getByText("robin@example.com")).toBeTruthy();
  });
});
