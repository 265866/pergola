import { expect, test } from "bun:test";
import { screen, within } from "@testing-library/react";
import { type NavGroup, SettingsLayout } from "../../../index";
import { show } from "../../render";

const sections: NavGroup[] = [
  { title: "This site", items: [{ label: "Appearance", href: "/settings" }] },
  {
    title: "Server",
    items: [
      {
        label: "Storage",
        href: "/settings/storage",
        badge: { kind: "count", count: 2, label: "2 not saved" },
        items: [{ label: "Old copies", href: "/settings/storage/old" }],
      },
    ],
  },
];

test("lists every page, and marks the one with the longest matching address", () => {
  show(
    <SettingsLayout sections={sections} currentPath="/settings/storage?tab=1">
      rows
    </SettingsLayout>,
  );
  const nav = within(screen.getByRole("navigation", { name: "Settings" }));
  expect(nav.getAllByRole("link")).toHaveLength(3);
  expect(document.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
  const link = nav.getByRole("link", { name: "Storage 2 not saved" });
  expect(link.getAttribute("aria-current")).toBe("page");
  expect(within(nav.getByRole("list", { name: "Server" })).getAllByRole("link")).toHaveLength(2);
});

test("adds no heading of its own, so the page keeps its order", () => {
  show(<SettingsLayout sections={sections}>rows</SettingsLayout>);
  expect(screen.queryByRole("heading")).toBeNull();
});

test("a single page has no list", () => {
  show(<SettingsLayout>rows</SettingsLayout>);
  expect(screen.queryByRole("navigation")).toBeNull();
  expect(screen.getByText("rows")).toBeTruthy();
});
