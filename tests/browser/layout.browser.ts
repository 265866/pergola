import { describe, expect, test } from "bun:test";
import type { Page } from "playwright-core";
import { galleryPages } from "./harness";

const open = galleryPages();

const box = async (page: Page, selector: string) => {
  const found = await page.locator(selector).first().boundingBox();
  if (!found) throw new Error(`${selector} is not drawn`);
  return found;
};
const shown = (page: Page, selector: string) => page.locator(selector).first().isVisible();
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

describe("the frame on a phone", () => {
  test("four links become a bottom bar that content can scroll clear of", async () => {
    const { page } = await open({ part: "AppShell", state: "Four links", width: 390, height: 844 });
    expect(await shown(page, ".pg-sidebar")).toBe(false);
    const bar = await box(page, ".pg-phone-bar");
    expect(bar.y + bar.height).toBe(844);
    expect(bar.height).toBeGreaterThanOrEqual(44);
    const padding = await page
      .locator(".pg-page-content")
      .evaluate((element) => Number.parseFloat(getComputedStyle(element).paddingBottom));
    expect(padding).toBeGreaterThan(bar.height);
    expect(await sideways(page)).toBeLessThanOrEqual(0);
  });

  test("seven links become a menu that holds focus and gives it back", async () => {
    const { page } = await open({
      part: "AppShell",
      state: "Banner and phone status",
      width: 390,
      height: 844,
    });
    const opener = page.getByRole("button", { name: "Open menu, 3 need attention" });
    await opener.tap();
    const menu = page.getByRole("dialog", { name: "Lookout" });
    await menu.waitFor();
    for (let press = 0; press < 25; press += 1) {
      await page.keyboard.press("Tab");
      const outside = await page.evaluate(() => {
        const active = document.activeElement;
        return active !== document.body && !active?.closest(".pg-sidebar");
      });
      expect(outside).toBe(false);
    }
    await page.keyboard.press("Escape");
    await menu.waitFor({ state: "detached" });
    expect(await opener.evaluate((element) => element === document.activeElement)).toBe(true);
    expect(await shown(page, ".pg-strip-phone-status")).toBe(true);
  });

  test("everything a finger presses is at least 44px", async () => {
    const { page } = await open({
      part: "AppShell",
      state: "Seven links, menu open on a phone",
      width: 390,
    });
    const small = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>(".pg-sidebar a, .pg-sidebar button")]
        .filter((element) => element.offsetParent !== null && !element.closest(".pg-sidebar-head"))
        .filter((element) => {
          const own = element.getBoundingClientRect().height;
          const area = Number.parseFloat(getComputedStyle(element, "::before").height) || 0;
          return Math.max(own, area) < 44;
        })
        .map((element) => element.textContent),
    );
    expect(small).toEqual([]);
  });

  test("fits a very narrow phone", async () => {
    for (const part of ["AppShell", "PhoneNav", "RightRail"]) {
      const { default: gallery } = await import(`../../gallery/parts/${part}.tsx`);
      for (const { name } of gallery.states) {
        const { page } = await open({ part, state: name, width: 320, height: 568 });
        expect({ part, name, sideways: await sideways(page) }).toEqual({ part, name, sideways: 0 });
      }
    }
  });
});

describe("the frame on a desktop", () => {
  test("the window scrolls, and the strip and sidebar stay", async () => {
    const { page } = await open({ part: "AppShell", state: "Four links", height: 300 });
    await page.evaluate(() => {
      const content = document.querySelector<HTMLElement>(".pg-page-content");
      if (content) content.style.minHeight = "2000px";
      window.scrollTo(0, 700);
    });
    expect(await page.evaluate(() => window.scrollY)).toBe(700);
    expect((await box(page, ".pg-strip")).y).toBe(0);
    expect((await box(page, ".pg-sidebar")).y).toBe(0);
  });

  test("the strip sticks under the banner", async () => {
    const { page } = await open({
      part: "AppShell",
      state: "Banner and phone status",
      height: 300,
    });
    const banner = await box(page, ".pg-shell-banner");
    await page.evaluate(() => {
      const content = document.querySelector<HTMLElement>(".pg-page-content");
      if (content) content.style.minHeight = "2000px";
      window.scrollTo(0, 700);
    });
    expect((await box(page, ".pg-strip")).y).toBeCloseTo(banner.height, 0);
  });

  test("folds to 52px, stays folded after a reload, and names its icons", async () => {
    const { page } = await open({ part: "AppShell", state: "Four links" });
    expect((await box(page, ".pg-sidebar")).width).toBe(200);
    await page.keyboard.press("Control+b");
    expect((await box(page, ".pg-sidebar")).width).toBe(52);
    await page.reload();
    expect((await box(page, ".pg-sidebar")).width).toBe(52);
    const link = page.getByRole("link", { name: "Alerts 2 need attention", exact: true });
    await link.focus();
    expect(await page.locator(".pg-sidebar-tip").textContent()).toBe("Alerts");
  });

  test("the rail is beside the page when wide, and under the headline when not", async () => {
    const wide = await open({ part: "RightRail", state: "Beside the page", width: 1280 });
    const [lead, rail, content] = [
      await box(wide.page, ".pg-page-lead"),
      await box(wide.page, ".pg-rail"),
      await box(wide.page, ".pg-page-content"),
    ];
    expect(rail.width).toBe(344);
    expect(rail.x).toBeGreaterThan(lead.x + 100);
    expect(content.y - (lead.y + lead.height)).toBeLessThanOrEqual(20);

    const narrow = await open({ part: "RightRail", state: "Beside the page", width: 1100 });
    const under = await box(narrow.page, ".pg-page-rail");
    expect(under.y).toBeGreaterThan((await box(narrow.page, ".pg-page-lead")).y);
    expect(under.y).toBeLessThan((await box(narrow.page, ".pg-page-content")).y);
  });

  test("Tab reaches the skip link first, and it leads to the content", async () => {
    const { page } = await open({ part: "AppShell", state: "Four links" });
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.activeElement?.textContent)).toBe("Skip to content");
    const before = page.url();
    await page.keyboard.press("Enter");
    expect(await page.evaluate(() => document.activeElement?.id)).toBe("pg-main");
    expect(page.url()).toBe(before);
  });
});

test("a held Enter key presses a button once", async () => {
  const { page } = await open({ part: "Button" });
  const button = page.getByRole("button", { name: "Skip" }).first();
  await button.evaluate((element) => {
    element.addEventListener("click", () => {
      element.dataset.clicks = String(Number(element.dataset.clicks ?? 0) + 1);
    });
  });
  await button.focus();
  for (let repeat = 0; repeat < 5; repeat += 1) await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  expect(await button.getAttribute("data-clicks")).toBe("1");
});
