import { describe, expect, test } from "bun:test";
import { act, fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import {
  AppShell,
  type AppShellProps,
  isLayerOpen,
  type NavItem,
  Page,
  type Tone,
  useAppShell,
} from "../../../index";
import { openLayer } from "../../../src/provider/layers";
import { expectFocus, show } from "../../render";

const nav: NavItem[] = Array.from({ length: 7 }, (_, index) => ({
  label: `Page ${index}`,
  href: `#${index}`,
}));
const shell = () => document.querySelector(".pg-shell");

describe("the sidebar's width", () => {
  test("changes with the button and with Control+B, and is kept", async () => {
    const view = show(<AppShell brand="Lookout" nav={nav} currentPath="#0" />);
    await userEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    expect(shell()?.hasAttribute("data-collapsed")).toBe(true);
    expect(localStorage.getItem("pergola.sidebar")).toBe("true");
    view.unmount();

    show(<AppShell brand="Lookout" nav={nav} currentPath="#0" />);
    expect(shell()?.hasAttribute("data-collapsed")).toBe(true);
    fireEvent.keyDown(window, { key: "b", ctrlKey: true });
    expect(shell()?.hasAttribute("data-collapsed")).toBe(false);
    fireEvent.keyDown(window, { key: "b", metaKey: true });
    expect(shell()?.hasAttribute("data-collapsed")).toBe(true);
  });

  test("leaves Control+B to a text editor", () => {
    show(
      <AppShell brand="Lookout" nav={nav} currentPath="#0">
        <div contentEditable suppressContentEditableWarning data-testid="editor" />
      </AppShell>,
    );
    fireEvent.keyDown(screen.getByTestId("editor"), { key: "b", ctrlKey: true });
    expect(shell()?.hasAttribute("data-collapsed")).toBe(false);
  });

  test("leaves Control+B alone while something is open over the page", () => {
    show(<AppShell brand="Lookout" nav={nav} currentPath="#0" />);
    const close = openLayer();
    fireEvent.keyDown(window, { key: "b", ctrlKey: true });
    expect(shell()?.hasAttribute("data-collapsed")).toBe(false);
    close();
    fireEvent.keyDown(window, { key: "b", ctrlKey: true });
    expect(shell()?.hasAttribute("data-collapsed")).toBe(true);
  });

  test("still works when storage is blocked", () => {
    const { getItem, setItem } = Storage.prototype;
    const blocked = () => {
      throw new Error("blocked");
    };
    Storage.prototype.getItem = blocked;
    Storage.prototype.setItem = blocked;
    try {
      show(<AppShell brand="Lookout" nav={nav} currentPath="#0" collapsedKey="blocked" />);
      fireEvent.keyDown(window, { key: "b", ctrlKey: true });
      expect(shell()?.hasAttribute("data-collapsed")).toBe(true);
    } finally {
      Storage.prototype.getItem = getItem;
      Storage.prototype.setItem = setItem;
    }
  });
});

describe("the phone menu", () => {
  const open = async () => {
    show(
      <AppShell brand="Lookout" nav={nav} currentPath="#0">
        <Page title="Overview" headline={<h1>Fine</h1>} />
      </AppShell>,
    );
    const opener = screen.getByRole("button", { name: "Open menu" });
    await userEvent.click(opener);
    return opener;
  };

  test("moves focus in, blocks the page, and counts as an open layer", async () => {
    await open();
    const dialog = screen.getByRole("dialog", { name: "Lookout" });
    expectFocus(dialog);
    expect(document.querySelector("main")?.hasAttribute("inert")).toBe(true);
    expect(isLayerOpen()).toBe(true);
  });

  test("its button counts every badge, in the worst tone, or shows the number it is given", () => {
    const count = (label: string, count: number, tone?: Tone): NavItem => ({
      label,
      href: `#${label}`,
      badge: { kind: "count", count, label: `${count} ${label}`, tone },
    });
    const menu = (more: Partial<AppShellProps>) => (
      <AppShell brand="Lookout" nav={nav} currentPath="#0" phoneNav="menu" {...more}>
        <Page title="Overview" headline={<h1>Fine</h1>} />
      </AppShell>
    );
    const drawn = () => {
      const badge = document.querySelector<HTMLElement>(".pg-strip-menu .pg-nav-badge");
      return badge && [badge.textContent, badge.dataset.tone];
    };
    const { rerender } = show(menu({}));
    expect(drawn()).toBeNull();
    rerender(menu({ nav: [count("running", 4), count("new", 3, "info")] }));
    expect(drawn()).toEqual(["7", "info"]);
    screen.getByRole("button", { name: "Open menu, 4 running, 3 new" });
    rerender(menu({ nav: [count("failed", 2, "danger"), count("late", 1, "warning")] }));
    expect(drawn()).toEqual(["3", "danger"]);
    screen.getByRole("button", { name: "Open menu, 3 need attention" });
    rerender(menu({ nav: [count("late", 1, "warning")], attention: 4 }));
    expect(drawn()).toEqual(["4", "warning"]);
    screen.getByRole("button", { name: "Open menu, 4 need attention" });
    rerender(menu({ attention: 4 }));
    expect(drawn()).toEqual(["4", "danger"]);
    rerender(menu({ nav: [count("late", 1, "warning")], attention: 0 }));
    expect(drawn()).toBeNull();
  });

  test("Escape closes it and focus goes back", async () => {
    const opener = await open();
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expectFocus(opener);
    expect(isLayerOpen()).toBe(false);
  });

  test("following a link closes it", async () => {
    await open();
    const link = document.querySelector<HTMLElement>('.pg-sidebar a[href="#3"]');
    if (link) fireEvent.click(link);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

test("the skip link moves focus and leaves the address alone", async () => {
  show(<AppShell brand="Lookout" nav={nav} currentPath="#0" />);
  const before = location.href;
  await userEvent.click(screen.getByRole("link", { name: "Skip to content" }));
  expect(document.activeElement?.tagName).toBe("MAIN");
  expect(location.href).toBe(before);
});

test("the app can open the menu itself", () => {
  function Opener() {
    const { setMenuOpen, menuOpen } = useAppShell();
    return (
      <button type="button" onClick={() => setMenuOpen(true)}>
        {menuOpen ? "open" : "closed"}
      </button>
    );
  }
  show(
    <AppShell brand="Lookout" currentPath="/" phoneNav="none">
      <Opener />
    </AppShell>,
  );
  act(() => screen.getByRole("button", { name: "closed" }).click());
  expect(screen.getByRole("dialog")).toBeTruthy();
});

test("tells the page of its layout, for what is outside of it, and takes that back", () => {
  const said = () =>
    Object.fromEntries(
      Object.entries(document.documentElement.dataset).filter(([name]) =>
        /^pg(Top|Bar|Menu)/.test(name),
      ),
    );
  const before = said();
  const { rerender, unmount } = show(
    <AppShell brand="Lookout" nav={nav.slice(0, 3)} currentPath="#0" />,
  );
  expect(said()).toEqual({ ...before, pgBar: "768" });
  rerender(<AppShell brand="Lookout" nav={nav.slice(0, 3)} currentPath="#0" phoneBelow={1024} />);
  expect(said()).toEqual({ ...before, pgBar: "1024" });
  rerender(
    <AppShell brand="Lookout" nav={nav} currentPath="#0">
      <Page title="Overview" />
    </AppShell>,
  );
  expect(said()).toEqual(before);
  act(() => screen.getByRole("button", { name: "Open menu" }).click());
  expect(said()).toEqual({ ...before, pgMenu: "768" });
  rerender(<AppShell brand="Lookout" nav={nav} currentPath="#0" layout="topbar" />);
  expect(document.documentElement.hasAttribute("data-pg-top")).toBe(true);
  unmount();
  expect(said()).toEqual(before);
});

test("a menu that was opened under another width is closed", () => {
  const { rerender } = show(
    <AppShell brand="Lookout" nav={nav} currentPath="#0" phoneBelow={1024}>
      <Page title="A" />
    </AppShell>,
  );
  act(() => screen.getByRole("button", { name: "Open menu" }).click());
  expect(isLayerOpen()).toBe(true);
  for (const phoneBelow of [768, 1024] as const) {
    rerender(
      <AppShell brand="Lookout" nav={nav} currentPath="#0" phoneBelow={phoneBelow}>
        <Page title="A" />
      </AppShell>,
    );
    expect(isLayerOpen()).toBe(false);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.querySelector("main")?.hasAttribute("inert")).toBe(false);
  }
});

test("a menu closes when the frame gets a top bar instead", () => {
  const shell = (layout: "sidebar" | "topbar") => (
    <AppShell brand="Lookout" nav={nav} currentPath="#0" layout={layout}>
      <Page title="A" />
    </AppShell>
  );
  const { rerender } = show(shell("sidebar"));
  act(() => screen.getByRole("button", { name: "Open menu" }).click());
  rerender(shell("topbar"));
  expect(isLayerOpen()).toBe(false);
  expect(document.querySelector("main")?.hasAttribute("inert")).toBe(false);
});

test("two shells each say what is theirs, and one that goes takes back only that", () => {
  const { dataset } = document.documentElement;
  const both = (hasTop: boolean) => (
    <StrictMode>
      <AppShell brand="Lookout" nav={nav} currentPath="#0" phoneBelow={1024}>
        <Page title="Overview" />
      </AppShell>
      {hasTop ? (
        <AppShell brand="Other" nav={nav.slice(0, 2)} currentPath="#0" layout="topbar" />
      ) : null}
    </StrictMode>
  );
  const { rerender, unmount } = show(both(true));
  expect(dataset.pgTop).toBe("");
  act(() => screen.getByRole("button", { name: "Open menu" }).click());
  expect([dataset.pgTop, dataset.pgMenu]).toEqual(["", "1024"]);
  rerender(both(false));
  expect([dataset.pgTop, dataset.pgMenu]).toEqual([undefined, "1024"]);
  unmount();
  expect(dataset.pgMenu).toBeUndefined();
});

test("a top bar has no menu to open, so nothing can block the page behind one", () => {
  function Opener() {
    const { setMenuOpen } = useAppShell();
    return (
      <button type="button" onClick={() => setMenuOpen(true)}>
        Open
      </button>
    );
  }
  show(
    <AppShell brand="Lookout" nav={nav} currentPath="#0" layout="topbar" phoneNav="menu">
      <Page title="Overview" />
      <Opener />
    </AppShell>,
  );
  expect(screen.queryByRole("button", { name: "Open menu" })).toBeNull();
  act(() => screen.getByRole("button", { name: "Open" }).click());
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.querySelector("main")?.hasAttribute("inert")).toBe(false);
});
