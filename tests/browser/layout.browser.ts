import { describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "playwright-core";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PARTS } from "../../contract/parts";
import { SignInScreen } from "../../src/layout/SignInScreen";
import { galleryPages, launch } from "./harness";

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

  test("a menu costs the page nothing before it is opened, and is whole until it has slid away", async () => {
    const { page } = await open({ part: "AppShell", state: "Banner and phone status", width: 390 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    // Whether the browser has drawn a link in the menu, wherever that is.
    const isDrawn = () =>
      page.evaluate(() => document.querySelector(".pg-sidebar .pg-nav-link")?.checkVisibility());
    expect(await isDrawn()).toBe(false);
    await page.getByRole("button", { name: "Open menu, 3 need attention" }).tap();
    await page.getByRole("dialog", { name: "Lookout" }).waitFor();
    expect(await isDrawn()).toBe(true);
    await page.waitForFunction(
      () => document.querySelector(".pg-sidebar")?.getAnimations().length === 0,
    );
    const closing = await page.evaluate(async () => {
      const menu = document.querySelector<HTMLElement>(".pg-sidebar");
      const link = menu?.querySelector(".pg-nav-link");
      const seen: { right: number; drawn: boolean | undefined }[] = [];
      menu?.querySelector<HTMLElement>(".pg-sidebar-close button")?.click();
      for (let frame = 0; frame < 60; frame += 1) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
        const { right = 0 } = menu?.getBoundingClientRect() ?? {};
        seen.push({ right: Math.round(right), drawn: link?.checkVisibility() });
      }
      return seen;
    });
    const inView = closing.filter(({ right }) => right > 0);
    expect(inView.length).toBeGreaterThan(2);
    expect(inView.filter(({ drawn }) => !drawn)).toEqual([]);
    expect(closing.at(-1)?.right).toBe(0);
    // Still out of reach for the Tab key, a screen reader and the browser's find.
    expect(await shown(page, ".pg-sidebar .pg-nav-link")).toBe(false);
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
    const parts = PARTS.filter(({ group }) => group === "A").map(({ slug }) => slug);
    await Promise.all(
      parts.map(async (part) => {
        const { default: gallery } = await import(`../../gallery/parts/${part}.tsx`);
        const states: { name: string; solo?: boolean }[] = gallery.states;
        const views = states.filter(({ solo }) => solo).map(({ name }) => ({ state: name }));
        const all = states.some(({ solo }) => !solo) ? [{}] : [];
        for (const view of [...all, ...views]) {
          const { page } = await open({ part, ...view, width: 320, height: 568 });
          expect({ part, view, sideways: await sideways(page) }).toEqual({
            part,
            view,
            sideways: 0,
          });
          await page.close();
        }
      }),
    );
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
    const tip = page.locator(".pg-sidebar-tip");
    expect(await tip.textContent()).toBe("Alerts");
    await page.keyboard.press("Escape");
    expect(await tip.count()).toBe(0);
    await page.getByRole("link", { name: "Watchlist" }).focus();
    expect(await tip.textContent()).toBe("Watchlist");
    // The names are there again, and folding it once more does not bring back an old one.
    await page.keyboard.press("Control+b");
    expect(await tip.count()).toBe(0);
    await page.keyboard.press("Control+b");
    expect(await tip.count()).toBe(0);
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

const activeText = (page: Page) =>
  page.evaluate(() => {
    const active = document.activeElement;
    return `${active?.tagName.toLowerCase()} ${active === document.body ? "" : active?.textContent}`.trim();
  });
const announced = (page: Page) => page.locator(".pg-shell > [role=status]").textContent();
/** Lets this much time pass on a page whose clock was stopped, with room to draw after each step. */
const pass = async (page: Page, ms: number) => {
  for (let left = ms; left > 0; left -= 50) await page.clock.runFor(Math.min(left, 50));
};

describe.concurrent("focus after moving to another page", () => {
  const start = async (width = 1280) => {
    const { page } = await open({ part: "SkipLink", state: "Moving between pages", width });
    return page;
  };
  /** Only `pass` moves its time, so a slow machine cannot miss the moment between two pages. */
  const startStopped = async () => {
    const page = await start();
    await page.clock.install();
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    return page;
  };
  const link = (page: Page, name: string) =>
    page.locator(".pg-sidebar").getByRole("link", { name, exact: true });
  const go = async (page: Page, name: string) => {
    await link(page, name).click();
    await page.locator(".pg-sidebar a[aria-current]", { hasText: name }).waitFor();
  };

  test("nothing moves on first load", async () => {
    const page = await startStopped();
    await pass(page, 1200);
    expect(await activeText(page)).toBe("body");
    expect(await announced(page)).toBe("");
  });

  test("goes to a heading that arrives after a read, at the top, and says the title", async () => {
    const page = await startStopped();
    await page.evaluate(() => window.scrollTo(0, 500));
    await go(page, "Late");
    await pass(page, 350);
    expect(await activeText(page)).toBe("a Late");
    await pass(page, 150);
    expect(await activeText(page)).toBe("h1 Late");
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await pass(page, 100);
    expect(await announced(page)).toBe("Late · Lookout");
  });

  test("does not mistake the old page's heading for the new one", async () => {
    const page = await startStopped();
    await go(page, "Kept");
    await pass(page, 550);
    expect(await page.locator("h1").textContent()).toBe("Start");
    expect(await activeText(page)).toBe("a Kept");
    expect(await announced(page)).toBe("");
    await pass(page, 150);
    expect(await activeText(page)).toBe("h1 Kept");
    await pass(page, 100);
    expect(await announced(page)).toBe("Kept · Lookout");
  });

  test("leaves a reader alone who has moved on while the page was loading", async () => {
    const page = await startStopped();
    await go(page, "Late");
    await page.keyboard.press("Tab");
    expect(await activeText(page)).toBe("a Kept");
    await pass(page, 1300);
    expect(await page.locator("h1").textContent()).toBe("Late");
    expect(await activeText(page)).toBe("a Kept");
  });

  test("leaves focus in a field that the new page put it in", async () => {
    const page = await startStopped();
    await go(page, "Field");
    await pass(page, 1200);
    expect(await page.evaluate(() => document.activeElement?.getAttribute("aria-label"))).toBe(
      "Name",
    );
    expect(await announced(page)).toBe("Field · Lookout");
  });

  test("goes to the content after a second when no heading comes", async () => {
    const page = await startStopped();
    await go(page, "Empty");
    await pass(page, 900);
    expect(await activeText(page)).toBe("a Empty");
    await pass(page, 150);
    expect(await page.locator("#pg-main:focus").count()).toBe(1);
  });

  test("Back moves focus too", async () => {
    const page = await start();
    await go(page, "Field");
    await page.getByLabel("Name").waitFor();
    await page.goBack();
    await page.locator("h1:focus").waitFor();
    expect(await activeText(page)).toBe("h1 Start");
  });

  test("a reader stepping through tabs stays on the tab and in place", async () => {
    const page = await startStopped();
    await go(page, "Tabs");
    await pass(page, 100);
    expect(await activeText(page)).toBe("h1 Tabs");
    await page.evaluate(() => window.scrollTo(0, 30));
    await page.getByRole("link", { name: "Tab two" }).click();
    await page.locator(".pg-tabs a[aria-current]", { hasText: "Tab two" }).waitFor();
    await pass(page, 1200);
    expect(await activeText(page)).toBe("a Tab two");
    expect(await page.evaluate(() => window.scrollY)).toBe(30);
  });

  test("goes to the heading from a phone's menu, not back to its button", async () => {
    const page = await start(390);
    await page.getByRole("button", { name: "Open menu" }).tap();
    await page.getByRole("dialog").getByRole("link", { name: "Late", exact: true }).tap();
    await page.locator("h1:focus").waitFor();
    expect(await activeText(page)).toBe("h1 Late");
  });
});

describe.concurrent("what sticks at the top", () => {
  const edges = (page: Page) =>
    page.evaluate(() => {
      const edge = (selector: string) => {
        const box = document.querySelector(selector)?.getBoundingClientRect();
        return box ? { top: Math.round(box.top), bottom: Math.round(box.bottom) } : null;
      };
      return {
        banner: edge(".pg-shell-banner"),
        strip: edge(".pg-strip"),
        tabs: edge(".pg-tabs"),
        content: edge("[data-sticks]"),
        rail: edge(".pg-rail-inside"),
      };
    });

  test.each([
    ["Stuck under a banner and the strip", 1280],
    ["Stuck under a banner and the strip", 900],
    ["Stuck under a banner and the strip", 390],
    ["Stuck, on more than one line", 390],
  ])("%s, at %dpx: no gap and no overlap", async (state, width) => {
    const { page } = await open({ part: "Tabs", state, width, height: 700 });
    await page.locator(".pg-tabs[data-stuck]").waitFor();
    const { banner, strip, tabs, content, rail } = await edges(page);
    expect(banner?.top).toBe(0);
    expect(strip?.top).toBe(banner?.bottom as number);
    expect(tabs?.top).toBe(strip?.bottom as number);
    expect(content?.top).toBe(tabs?.bottom as number);
    if (width >= 1192) expect(rail?.top).toBe(strip?.bottom as number);
    if (state.includes("line")) expect((tabs?.bottom ?? 0) - (tabs?.top ?? 0)).toBeGreaterThan(100);

    // A jump to a line, or focus from the keyboard, must not land under any of them.
    const clear = await page.evaluate(() =>
      Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop),
    );
    expect(clear).toBeGreaterThanOrEqual(tabs?.bottom as number);
  });

  test("nothing shows through the banner, the strip or the tabs", async () => {
    const { page } = await open({ part: "Tabs", state: "Stuck under a banner and the strip" });
    const colors = await page.evaluate(() =>
      [".pg-shell-banner", ".pg-strip", ".pg-tabs"].map((selector) => {
        const element = document.querySelector(selector);
        return element ? getComputedStyle(element).backgroundColor : null;
      }),
    );
    expect(colors).toEqual(["rgb(0, 0, 0)", "rgb(0, 0, 0)", "rgb(0, 0, 0)"]);
  });

  test("the tabs say so only while they are stuck", async () => {
    const { page } = await open({ part: "Tabs", state: "Stuck under a banner and the strip" });
    await page.locator(".pg-tabs-lead").waitFor();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.locator(".pg-tabs-lead").waitFor({ state: "detached" });
    expect(await page.locator(".pg-tabs[data-stuck]").count()).toBe(0);
  });

  test("under a top bar, tabs stick to it and the strip scrolls away", async () => {
    const { page } = await open({ part: "Tabs", state: "Stuck under a banner and the strip" });
    await page.locator(".pg-shell").evaluate((shell) => {
      shell.dataset.layout = "topbar";
    });
    await page.evaluate(() => window.scrollTo(0, 500));
    const { banner, strip, tabs, content } = await edges(page);
    expect(strip?.bottom).toBeLessThan(0);
    expect(tabs?.top).toBe((banner?.bottom as number) + 52);
    expect(content?.top).toBe(tabs?.bottom as number);
  });
});

describe.concurrent("tabs that do not fit", () => {
  const inView = (page: Page, name: string) =>
    page
      .getByRole("link", { name, exact: true })
      .first()
      .evaluate((tab) => {
        const list = tab.closest(".pg-tabs-list")?.getBoundingClientRect();
        const box = tab.getBoundingClientRect();
        return list !== undefined && box.left >= list.left - 1 && box.right <= list.right + 1;
      });
  const more = (page: Page) =>
    page.getByRole("navigation", { name: "Many pages" }).getAttribute("data-more");

  test("start at the current one, and still do after a resize", async () => {
    const { page } = await open({ part: "Tabs", width: 390 });
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    expect(await inView(page, "Releases")).toBe(true);
    expect(await more(page)).toBe("both");
    await page.setViewportSize({ width: 320, height: 800 });
    await page.waitForTimeout(100);
    expect(await inView(page, "Releases")).toBe(true);
  });

  test("can all be reached with the keyboard and with a wheel", async () => {
    const { page } = await open({ part: "Tabs" });
    const bar = page.getByRole("navigation", { name: "Many pages" });
    await bar.getByRole("link", { name: "History" }).focus();
    await page.locator('.pg-tabs[data-more="start"]').waitFor();
    expect(await inView(page, "History")).toBe(true);
    await bar.hover();
    await page.mouse.wheel(0, -2000);
    await page.locator('.pg-tabs[data-more="end"]').waitFor();
    expect(await inView(page, "Overview")).toBe(true);
  });

  test("a blocked one says why where a finger can read it", async () => {
    const { page } = await open({ part: "Tabs", width: 320 });
    await page.getByRole("button", { name: /^Compare/ }).tap({ force: true });
    const reason = page.locator(".pg-tabs-reason");
    expect(await reason.textContent()).toBe("There is only one copy so far.");
    const found = await box(page, ".pg-tabs-reason");
    expect(found.x).toBeGreaterThanOrEqual(0);
    expect(found.x + found.width).toBeLessThanOrEqual(320);
  });
});

describe.concurrent("the title and what is around it", () => {
  test.each([
    "AppShell",
    "PageHeader",
    "PhoneNav",
    "RightRail",
    "SettingsLayout",
    "SignInScreen",
    "SkipLink",
    "Tabs",
  ])("every page of %s has exactly one main heading and one main landmark", async (part) => {
    const { default: gallery } = await import(`../../gallery/parts/${part}.tsx`);
    const states: { name: string; solo?: boolean }[] = gallery.states;
    for (const { name } of states.filter(({ solo }) => solo)) {
      const { page } = await open({ part, state: name });
      const count = async (selector: string) => page.locator(selector).count();
      expect({ name, h1: await count("h1"), main: await count("main") }).toEqual({
        name,
        h1: 1,
        main: 1,
      });
      await page.close();
    }
  });

  test("a phone keeps the main action and the kept one, and moves the rest", async () => {
    const shownNames = async (width: number) => {
      const { page } = await open({ part: "PageHeader", width });
      const state = page.locator('[data-state="Five actions, so some are in a menu"]');
      const names: string[] = [];
      for (const button of await state.locator(".pg-button:not(.pg-icon-button)").all()) {
        if (await button.isVisible()) names.push((await button.textContent()) ?? "");
      }
      return names;
    };
    expect(await shownNames(1280)).toEqual(["Check now", "Pause", "Add item"]);
    expect(await shownNames(390)).toEqual(["Check now", "Add item"]);
  });

  test("the last crumb gives way first, and a path is never cut", async () => {
    const { page } = await open({ part: "Breadcrumbs", width: 390 });
    const cut = await page
      .locator(".pg-crumb")
      .evaluateAll((crumbs) =>
        crumbs
          .filter((crumb) => crumb.scrollWidth > crumb.clientWidth)
          .map((crumb) => crumb.textContent?.slice(0, 11)),
      );
    expect(cut).toEqual(["A page with"]);
  });

  test("tabs, crumbs and settings pages answer to 44px under a finger", async () => {
    for (const part of ["Tabs", "Breadcrumbs", "SettingsLayout"]) {
      const { page } = await open({ part, width: 390 });
      const small = await page
        .locator(".pg-tab, .pg-crumb[href], .pg-settings-link")
        .evaluateAll(
          (elements) =>
            elements
              .map((element) => element.getBoundingClientRect())
              .filter(({ width, height }) => width < 43.5 || height < 43.5).length,
        );
      expect({ part, small }).toEqual({ part, small: 0 });
    }
  });
});

test("settings pages are beside the content when wide, and all shown above it when not", async () => {
  const wide = await open({ part: "SettingsLayout", state: "In a page" });
  const side = await box(wide.page, ".pg-settings-nav");
  const rows = await box(wide.page, ".pg-settings-content");
  expect(rows.x).toBeGreaterThan(side.x + side.width);
  expect(rows.width).toBe(720);

  const { page } = await open({ part: "SettingsLayout", state: "In a page", width: 390 });
  const nav = await box(page, ".pg-settings-nav");
  expect((await box(page, ".pg-settings-content")).y).toBeGreaterThan(nav.y + nav.height);
  for (const link of await page.locator(".pg-settings-link").all()) {
    const found = await link.boundingBox();
    expect(found && found.x >= 0 && found.x + found.width <= 390).toBe(true);
  }
});

describe.concurrent("a sign-in page that a server writes", () => {
  const css = readFileSync(join(import.meta.dir, "../../static.css"), "utf8");
  const hash = createHash("sha256").update(css).digest("base64");
  /** No scripts, no files, and no style but the one with this hash. */
  const policy = `default-src 'none'; style-src 'sha256-${hash}'; form-action 'self'; base-uri 'none'`;
  const markup = renderToStaticMarkup(
    createElement(
      SignInScreen,
      {
        brand: "Lookout",
        title: "Sign in",
        fields: createElement("input", { name: "token", "aria-label": "Token" }),
        footer: "Ask an administrator for a token.",
      },
      "With the token from the server.",
    ),
  );
  const html = (attributes: string) =>
    `<!doctype html><html lang="en"${attributes}><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Sign in</title><style>${css}</style></head>
<body>${markup.replace("<form", '<form method="post" action="/sign-in"')}</body></html>`;

  test("works without JavaScript under a policy with one inlined stylesheet", async () => {
    let sent = "";
    const server = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      async fetch(request) {
        if (request.method === "POST") {
          sent = await request.text();
          return new Response("Signed in");
        }
        const dark = new URL(request.url).pathname === "/dark" ? ' data-theme="dark"' : "";
        return new Response(html(dark), {
          headers: { "content-type": "text/html", "content-security-policy": policy },
        });
      },
    });
    const browser = await launch();
    try {
      for (const phone of [false, true]) {
        const context = await browser.newContext({
          javaScriptEnabled: false,
          colorScheme: "light",
          viewport: phone ? { width: 320, height: 568 } : { width: 1280, height: 800 },
          hasTouch: phone,
          isMobile: phone,
        });
        const page = await context.newPage();
        const problems: string[] = [];
        page.on("console", (message) => problems.push(message.text()));
        page.on("request", (request) => {
          if (request.resourceType() !== "document") problems.push(request.url());
        });
        await page.goto(server.url.href);
        const width = phone ? 320 : 1280;
        const card = await box(page, ".pg-sign-in-card");
        expect(card.width).toBe(phone ? 292 : 380);
        expect(Math.abs(card.x * 2 + card.width - width)).toBeLessThanOrEqual(1);
        const button = await box(page, ".pg-button");
        expect(button.height).toBeGreaterThanOrEqual(phone ? 44 : 32);
        expect(button.width).toBe(phone ? 292 : 330);
        const color = (selector: string) =>
          page.locator(selector).evaluate((element) => getComputedStyle(element).backgroundColor);
        expect(await color("body")).toBe("rgb(255, 255, 255)");
        expect(await color(".pg-button")).toBe("rgb(28, 27, 25)");
        await page.goto(`${server.url.href}dark`);
        expect(await color("body")).toBe("rgb(0, 0, 0)");
        expect(problems).toEqual([]);

        await page.getByLabel("Token").fill("abc");
        await page.getByRole("button", { name: "Sign in" }).click();
        await page.getByText("Signed in").waitFor();
        expect(sent).toBe("token=abc");
        await context.close();
      }
    } finally {
      await browser.close();
      await server.stop(true);
    }
  });

  test("on a phone it starts at the top, clear of the keyboard", async () => {
    const { page } = await open({ part: "SignInScreen", state: "Try again", width: 390 });
    expect((await box(page, ".pg-sign-in-card")).y).toBeLessThan(40);
    const wide = await open({ part: "SignInScreen", state: "Try again" });
    const card = await box(wide.page, ".pg-sign-in-card");
    const footer = await box(wide.page, ".pg-sign-in-footer");
    expect(footer.y - (card.y + card.height)).toBe(16);
  });
});

test("a menu that is a page's only button on a phone stands beside the title", async () => {
  const name = "Nothing to keep on a phone, so only a menu";
  const { page } = await open({ part: "PageHeader", width: 390 });
  const state = page.locator(`[data-state="${name}"]`);
  const [title, menu] = await Promise.all([
    state.getByRole("heading").boundingBox(),
    state.getByRole("button", { name: "More actions" }).boundingBox(),
  ]);
  expect(menu?.y).toBeLessThan((title?.y ?? 0) + 20);
  expect((menu?.x ?? 0) + (menu?.width ?? 0)).toBeLessThanOrEqual(390);
  expect((title?.x ?? 0) + (title?.width ?? 0)).toBeLessThanOrEqual(menu?.x ?? 0);
});

describe("a line of tabs that scrolls", () => {
  const MANY = '[data-state="More than fit"] .pg-tabs-list';
  const inView = (page: Page) =>
    page.locator(MANY).evaluate((list) => {
      const frame = list.getBoundingClientRect();
      const tab = list.querySelector('[aria-current="page"]')?.getBoundingClientRect();
      return !!tab && tab.left >= frame.left - 1 && tab.right <= frame.right + 1;
    });
  /** Numbers that come later make the first tabs wider. */
  const grow = (page: Page) =>
    page.locator(MANY).evaluate(async (list) => {
      for (const tab of [...list.querySelectorAll(".pg-tab")].slice(0, 3)) tab.append(" 1,234,567");
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    });

  test("keeps the current one in view while the others grow", async () => {
    for (const width of [420, 560, 700]) {
      const { page } = await open({ part: "Tabs", width });
      expect({ width, isInView: await inView(page) }).toEqual({ width, isInView: true });
      await grow(page);
      await grow(page);
      expect({ width, isInView: await inView(page) }).toEqual({ width, isInView: true });
    }
  });

  test("stays there too when another tab comes", async () => {
    const { page } = await open({ part: "Tabs", width: 420 });
    const list = page.locator('[data-state="One more tab"] .pg-tabs-list');
    await list.evaluate((one) => one.scrollTo({ left: 0 }));
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(done)));
    await page.getByRole("button", { name: "Add a tab" }).click();
    await page.getByRole("link", { name: "Archive" }).waitFor({ state: "attached" });
    await page.waitForTimeout(100);
    expect(await list.evaluate((one) => one.scrollLeft)).toBe(0);
  });

  test("stays where the reader scrolled it to", async () => {
    const { page } = await open({ part: "Tabs", width: 420 });
    const list = page.locator(MANY);
    await list.evaluate((one) => one.scrollTo({ left: 0 }));
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(done)));
    await grow(page);
    expect(await list.evaluate((one) => one.scrollLeft)).toBe(0);
  });
});

test("a long version stays in the sidebar, beside its button", async () => {
  const { page } = await open({ part: "Sidebar", state: "Groups and badges" });
  const line = page.locator(".pg-sidebar-foot-line").first();
  await line.evaluate((one) => {
    const version = one.querySelector(".pg-sidebar-version");
    if (version) version.textContent = "7f3c9d21e8b04a6f9c1d2e3f4a5b6c7d8e9f0a1b";
  });
  const [version, button] = await line.evaluate((one) =>
    [...one.children].map((child) => {
      const { left, right } = child.getBoundingClientRect();
      const { scrollWidth, clientWidth } = child;
      return { left, right, isCut: scrollWidth > clientWidth + 1 };
    }),
  );
  expect(version?.isCut).toBe(false);
  expect(version?.right).toBeLessThanOrEqual(button?.left as number);
  expect(button?.right).toBeLessThanOrEqual(200);
});

test("a wheel that counts in lines or pages moves a line of tabs as far as one that counts in pixels", async () => {
  const { page } = await open({ part: "Tabs", width: 390 });
  const moved = await page.evaluate(() => {
    const list = document.querySelector<HTMLElement>('[data-state="More than fit"] .pg-tabs-list');
    if (!list) return null;
    const turn = (deltaMode: number, deltaY: number, isTaken = false) => {
      list.scrollLeft = 0;
      const event = new WheelEvent("wheel", { deltaMode, deltaY, bubbles: true, cancelable: true });
      if (isTaken)
        window.addEventListener("wheel", (one) => one.preventDefault(), {
          capture: true,
          once: true,
          passive: false,
        });
      list.dispatchEvent(event);
      return list.scrollLeft;
    };
    return {
      pixels: turn(0, 48),
      lines: turn(1, 3),
      pages: turn(2, 1),
      taken: turn(0, 48, true),
      room: list.scrollWidth - list.clientWidth,
      wide: list.clientWidth,
    };
  });
  expect(moved?.pixels).toBe(48);
  expect(moved?.lines).toBe(48);
  expect(moved?.pages).toBe(Math.min(moved?.wide ?? 0, moved?.room ?? 0));
  expect(moved?.taken).toBe(0);
});

test("Tab to a control of the strip leaves a page that was scrolled where it is", async () => {
  const { page } = await open({
    part: "PageHeader",
    state: "A whole page",
    width: 1280,
    height: 400,
  });
  await page.evaluate(() => {
    const more = document.createElement("div");
    more.style.height = "3000px";
    document.querySelector(".pg-page-content")?.append(more);
    window.scrollTo(0, 900);
  });
  await page.waitForFunction(() => window.scrollY === 900);
  const before = page.locator(".pg-strip").getByRole("link").first();
  await before.evaluate((one) => (one as HTMLElement).focus({ preventScroll: true }));
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => document.activeElement?.closest(".pg-strip") !== null)).toBe(
    true,
  );
  await page.waitForTimeout(100);
  expect(await page.evaluate(() => window.scrollY)).toBe(900);
});
