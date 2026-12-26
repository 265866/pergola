import { expect, test } from "bun:test";
import { screen, within } from "@testing-library/react";
import { AppShell, type AppShellProps, IconBell, IconList, type NavItem } from "../../../index";
import { alike } from "../../../src/layout/alike";
import { show } from "../../render";

let drawn: string[] = [];
function Icon({ name }: { name: string }) {
  drawn.push(name);
  return <i data-icon={name} />;
}

/** Written anew each time, as most apps do. */
const links = (change: Partial<NavItem> = {}): NavItem[] => [
  { label: "Overview", href: "/", icon: <Icon name="overview" />, matches: ["/items"] },
  {
    label: "Alerts",
    href: "/alerts",
    icon: <Icon name="alerts" />,
    badge: { kind: "count", count: 2, label: "2 new" },
    ...change,
  },
];
const shell = (props: Partial<AppShellProps> = {}) => (
  <AppShell brand="Lookout" nav={links()} currentPath="/" {...props} />
);
const inSidebar = () => within(screen.getByRole("banner"));

test("links that say the same are not drawn again, and a changed one is drawn alone", () => {
  const view = show(shell());
  drawn = [];
  view.rerender(shell());
  expect(drawn).toEqual([]);
  view.rerender(shell({ nav: links({ badge: { kind: "count", count: 3, label: "3 new" } }) }));
  expect(inSidebar().getByRole("link", { name: /Alerts\s*3 new/ })).toBeTruthy();
  expect(within(screen.getByRole("banner")).getAllByRole("link")).toHaveLength(3);
  // The sidebar draws the one, and the phone's bar is drawn as a whole.
  expect(drawn.filter((name) => name === "overview").length).toBeLessThan(2);
});

test("whatever changes in a link shows", () => {
  const view = show(shell());
  const alerts = () => inSidebar().getByRole("link", { name: /Alerts/ });
  for (const [change, shows] of [
    [{ href: "/news" }, () => alerts().getAttribute("href") === "/news"],
    [{ icon: <Icon name="bell" /> }, () => alerts().querySelector("[data-icon=bell]") !== null],
    [{ icon: <IconBell /> }, () => alerts().querySelector("svg") !== null],
    [{ icon: "!" }, () => alerts().querySelector(".pg-nav-icon")?.textContent === "!"],
    [{ external: true }, () => alerts().getAttribute("target") === "_blank"],
    [{ current: true }, () => alerts().getAttribute("aria-current") === "page"],
    [
      { current: true, items: [{ label: "Old", href: "/alerts/old" }] },
      () => inSidebar().queryByRole("link", { name: "Old" }) !== null,
    ],
    [{ badge: undefined }, () => !alerts().textContent?.includes("new")],
  ] as const) {
    view.rerender(shell({ nav: links(change) }));
    expect(shows()).toBe(true);
  }
  view.rerender(shell({ nav: links().slice(0, 1) }));
  expect(inSidebar().queryByRole("link", { name: /^Alerts/ })).toBeNull();
  view.rerender(shell({ nav: undefined }));
  expect(screen.queryByRole("navigation")).toBeNull();
});

test("the current link moves with the address", () => {
  const view = show(shell());
  const current = () =>
    inSidebar()
      .getAllByRole("link")
      .filter((link) => link.getAttribute("aria-current"))
      .map((link) => link.getAttribute("href"));
  expect(current()).toEqual(["/"]);
  view.rerender(shell({ currentPath: "/alerts/7" }));
  expect(current()).toEqual(["/alerts"]);
  view.rerender(shell({ currentPath: "/items/3" }));
  expect(current()).toEqual(["/"]);
});

test("the words of the provider reach links that stay the same", () => {
  const nav = links();
  const view = show(<AppShell brand="Lookout" nav={nav} currentPath="/" />, {
    formatText: (text) => text.toUpperCase(),
  });
  expect(within(view.container).getAllByText("ALERTS").length).toBeGreaterThan(0);
});

test("compares groups, links and icons, and nothing it cannot see through", () => {
  const nav = () => [
    { title: "Watch", items: links() },
    { title: "Manage", items: [{ label: "Lists", href: "/lists", icon: <IconList size={14} /> }] },
  ];
  expect(alike(nav(), nav())).toBe(true);
  expect(alike([undefined, Number.NaN], [undefined, Number.NaN])).toBe(true);
  const icon = <IconList key="a" />;
  const loop: { self?: unknown } = {};
  loop.self = loop;
  const other: { self?: unknown } = {};
  other.self = other;
  class Live {
    get label() {
      return "Live";
    }
  }
  for (const [a, b] of [
    [nav(), nav().slice(1)],
    [icon, {}],
    [{}, icon],
    [icon, <IconList key="b" />],
    [icon, <IconList key="a" size={3} />],
    [icon, <IconBell key="a" />],
    [[1, 2], [1]],
    [{ 0: 1 }, [1]],
    [{ href: "/" }, { href: "/", badge: null }],
    [{ run: () => 1 }, { run: () => 1 }],
    [new Live(), new Live()],
    [new Live(), {}],
    [
      {
        get count() {
          return 1;
        },
      },
      {
        get count() {
          return 1;
        },
      },
    ],
    [loop, other],
    [null, {}],
  ] as const) {
    expect(alike(a, b)).toBe(false);
  }
});
