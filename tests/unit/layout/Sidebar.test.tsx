import { describe, expect, test } from "bun:test";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppShell, type Nav } from "../../../index";
import { countAttention, findCurrent, isUnder, toGroups } from "../../../src/layout/nav";
import { show } from "../../render";

const nav: Nav = [
  {
    title: "Watch",
    items: [
      { label: "Overview", href: "/", matches: ["/items"] },
      {
        label: "Alerts",
        href: "/alerts",
        badge: { kind: "count", count: 2, label: "2 need attention", tone: "danger" },
      },
    ],
  },
  {
    title: "Manage",
    items: [
      { label: "Settings", href: "/settings", items: [{ label: "Mail", href: "/settings/mail" }] },
      { label: "Settlements", href: "/settlements" },
    ],
  },
];

describe("which link is current", () => {
  test.each([
    ["/", "Overview"],
    ["/items/7", "Overview"],
    ["/alerts?page=2", "Alerts"],
    ["/settings", "Settings"],
    ["/settings/mail/new", "Mail"],
    ["/settlements", "Settlements"],
    ["/nowhere", undefined],
  ])("%s", (path, label) => {
    expect(findCurrent(nav, path)?.label).toBe(label as string);
  });

  test("works with addresses in the hash", () => {
    const hashes: Nav = [
      { label: "Services", href: "#" },
      { label: "One", href: "#host=one" },
    ];
    expect(findCurrent(hashes, "#host=one&hour=3")?.label).toBe("One");
    expect(findCurrent(hashes, "#")?.label).toBe("Services");
    expect(isUnder("#host=one", "#host=oneself")).toBe(false);
  });

  test("the app can settle it", () => {
    const items: Nav = [
      { label: "A", href: "/a", current: false },
      { label: "B", href: "/b", current: true },
    ];
    expect(findCurrent(items, "/a")?.label).toBe("B");
  });
});

test("loose links around a group become groups of their own", () => {
  const groups = toGroups([
    { label: "A", href: "/a" },
    { title: "G", items: [] },
    { label: "B", href: "/b" },
  ]);
  expect(groups.map((group) => group.title)).toEqual([undefined, "G", undefined]);
});

test("counts only what needs attention", () => {
  expect(countAttention(nav)).toBe(2);
  expect(
    countAttention([
      { label: "A", href: "/a", badge: { kind: "alert", label: "overdue" } },
      { label: "B", href: "/b", badge: { kind: "count", count: 9, label: "9 new", tone: "info" } },
      { label: "C", href: "/c", badge: { kind: "dot", tone: "danger", label: "down" } },
      { label: "D", href: "/d", badge: { kind: "dot", tone: "ok", label: "up" } },
    ]),
  ).toBe(2);
});

describe("in the page", () => {
  const sidebar = () => {
    const element = document.querySelector<HTMLElement>(".pg-sidebar");
    if (!element) throw new Error("no sidebar");
    return within(element);
  };

  test("names each link with what its badge means, and marks one as current", () => {
    show(<AppShell brand="Lookout" nav={nav} currentPath="/alerts" />);
    const link = sidebar().getByRole("link", { name: "Alerts 2 need attention" });
    expect(link.getAttribute("aria-current")).toBe("page");
    expect(document.querySelectorAll('.pg-sidebar [aria-current="page"]')).toHaveLength(1);
  });

  test("shows the pages under a link only while it is open", () => {
    const view = show(<AppShell brand="Lookout" nav={nav} currentPath="/" />);
    expect(sidebar().queryByRole("link", { name: "Mail" })).toBeNull();
    view.rerender(<AppShell brand="Lookout" nav={nav} currentPath="/settings/mail" />);
    expect(sidebar().getByRole("link", { name: "Mail" }).getAttribute("aria-current")).toBe("page");
  });

  test("a link without an icon has letters for the folded sidebar, which nobody hears", () => {
    show(<AppShell brand="Lookout" nav={nav} currentPath="/" />);
    const link = sidebar().getByRole("link", { name: "Overview" });
    expect(link.querySelector('[aria-hidden="true"]')?.textContent).toBe("Ov");
  });

  test("the brand is a link with a mark", () => {
    show(<AppShell brand={{ name: "Lookout", href: "#top" }} nav={nav} currentPath="/" />);
    expect(sidebar().getByRole("link", { name: "Lookout" }).getAttribute("href")).toBe("#top");
  });

  test("the theme button steps through the choices it is given", async () => {
    show(<AppShell brand="Lookout" currentPath="/" nav={[]} themeSwitch={["dark", "light"]} />);
    const theme = () => screen.getByRole("button", { name: /^Theme/ });
    const seen = [];
    for (let press = 0; press < 3; press += 1) {
      await userEvent.click(theme());
      seen.push(theme().getAttribute("aria-label"));
    }
    expect(new Set(seen).size).toBe(2);
    expect(seen.join()).not.toMatch(/system/i);
  });
});
