import { describe, expect, test } from "bun:test";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppShell } from "../../../index";
import { findCurrent, isUnder, type Nav, sumBadges, toGroups } from "../../../src/layout/nav";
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

test("adds up what the links show, in the worst of their tones", () => {
  expect(sumBadges(nav)).toEqual({ count: 2, tone: "danger", words: undefined });
  const calm: Nav = [
    { label: "A", href: "/a", badge: { kind: "count", count: 9, label: "9 new", tone: "info" } },
    { label: "B", href: "/b", badge: { kind: "count", count: "4", label: "4 running" } },
    {
      label: "C",
      href: "/c",
      badge: { kind: "count", count: 0, label: "0 failed", tone: "danger" },
    },
    { label: "D", href: "/d", badge: { kind: "dot", tone: "ok", label: "up" } },
  ];
  expect(sumBadges(calm)).toEqual({ count: 13, tone: "info", words: "9 new, 4 running" });
  expect(
    sumBadges([
      ...calm,
      { label: "E", href: "/e", badge: { kind: "alert", label: "overdue" } },
      { label: "F", href: "/f", badge: { kind: "dot", tone: "warning", label: "slow" } },
    ]),
  ).toEqual({ count: 15, tone: "danger", words: "9 new, 4 running, overdue, slow" });
  expect(sumBadges([])).toEqual({ count: 0, tone: "neutral", words: undefined });
  // Links under a link count too, unless that one has a count, which is often of them.
  const running = { kind: "count", count: 5, label: "5 running", tone: "info" } as const;
  const items = [{ label: "Inner", href: "/a/b", badge: running }];
  const inner = { count: 5, tone: "info", words: "5 running" } as const;
  expect(sumBadges([{ label: "A", href: "/a", items }])).toEqual(inner);
  const well = { kind: "dot", tone: "ok", label: "Well" } as const;
  expect(sumBadges([{ label: "A", href: "/a", badge: well, items }])).toEqual(inner);
  expect(sumBadges([{ label: "A", href: "/a", badge: running, items }])).toEqual(inner);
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
