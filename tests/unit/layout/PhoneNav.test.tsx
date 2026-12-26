import { describe, expect, test } from "bun:test";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppShell, type NavItem, Page } from "../../../index";
import { show } from "../../render";

const links = (count: number): NavItem[] =>
  Array.from({ length: count }, (_, index) => ({ label: `Page ${index}`, href: `/${index}` }));
const mode = () => document.querySelector(".pg-shell")?.getAttribute("data-phone-nav");
const bar = () => document.querySelector(".pg-phone-bar");

describe("how a phone reaches the pages", () => {
  test.each([
    [0, "none"],
    [1, "bar"],
    [5, "bar"],
    [6, "menu"],
  ])("%d links: %s", (count, expected) => {
    show(<AppShell brand="Lookout" nav={links(count)} currentPath="/0" />);
    expect(mode()).toBe(expected);
    expect(bar() !== null).toBe(expected === "bar");
  });

  test("the app can turn both off", () => {
    show(<AppShell brand="Lookout" nav={links(3)} currentPath="/0" phoneNav="none" />);
    expect(mode()).toBe("none");
  });

  test("the app can put its own links in the bar, and More opens the menu", async () => {
    show(
      <AppShell
        brand="Lookout"
        nav={links(7)}
        currentPath="/6"
        phoneItems={[
          { label: "Achievements", shortLabel: "Trophies", href: "/trophies" },
          { opensMenu: true, label: "More" },
        ]}
      />,
    );
    expect(bar()?.textContent).toBe("TrophiesMore");
    const more = screen.getByRole("button", { name: "More" });
    expect(more.dataset.current).toBe("true");
    await userEvent.click(more);
    expect(screen.getByRole("dialog", { name: "Lookout" })).toBeTruthy();
  });

  test("the button that opens the menu can say more than its word", () => {
    const more = { label: "More pages, showing Storage", shortLabel: "Storage" };
    show(
      <AppShell
        brand="Lookout"
        nav={links(7)}
        currentPath="/6"
        phoneItems={[
          { ...more, opensMenu: true, badge: { kind: "count", count: 2, label: "2 new" } },
        ]}
      />,
    );
    const button = screen.getByRole("button", { name: "More pages, showing Storage 2 new" });
    expect(button.querySelector(".pg-phone-bar-label")?.textContent).toBe("Storage");
  });

  test("a page can hide the bar while it is open", () => {
    const shell = (page: React.ReactNode) => (
      <AppShell brand="Lookout" nav={links(2)} currentPath="/0">
        {page}
      </AppShell>
    );
    const view = show(shell(<Page title="Live" hidePhoneBar headline={<h1>Live</h1>} />));
    expect(bar()).toBeNull();
    view.rerender(shell(<p>Another page</p>));
    expect(bar()).not.toBeNull();
  });
});
