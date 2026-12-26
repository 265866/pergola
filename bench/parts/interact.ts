import type { Browser, CDPSession, Page } from "playwright-core";
import {
  check,
  DESKTOP,
  launch,
  limiterOf,
  minus,
  openTab,
  PHONE,
  STILL,
  totals,
} from "../lib/browser";
import { type Counted, countWork, mostRendered } from "../lib/count";
import { installProbe } from "../lib/probe";
import { openSite, type Site } from "../lib/site";
import { about, calls, exact, type Part, type Sample } from "../lib/types";

type Press = "menu" | "dialog" | "select" | "switch" | "theme" | "fold" | "search" | "sort";

interface Scene {
  name: string;
  view: typeof DESKTOP | typeof PHONE;
  rows: number;
  presses: readonly Press[];
}

/** Each scene is a page of its own. A press is the first of its kind, as a person's is. */
const SCENES: readonly Scene[] = [
  {
    name: "desktop-70",
    view: DESKTOP,
    rows: 70,
    presses: ["menu", "select", "dialog", "switch", "fold", "theme"],
  },
  { name: "phone-70", view: PHONE, rows: 70, presses: ["menu", "dialog", "switch"] },
  { name: "desktop-500", view: DESKTOP, rows: 500, presses: ["fold", "theme", "sort", "search"] },
];

const target = (page: Page, press: Press) =>
  ({
    menu: page.getByRole("button", { name: "Item actions" }),
    dialog: page.getByRole("button", { name: "New item" }),
    select: page.getByRole("combobox", { name: "Kind" }),
    switch: page.getByRole("switch", { name: "Paused" }),
    theme: page.getByRole("button", { name: /^Theme/ }),
    fold: page.locator(".pg-sidebar [aria-expanded]"),
    search: page.getByRole("searchbox"),
    sort: page.getByRole("columnheader", { name: "Size" }).getByRole("button"),
  })[press];

/** Puts the pointer or focus in place first, so only the press itself is measured. */
async function prepare(page: Page, cdp: CDPSession, press: Press, how: "mouse" | "touch" | "keys") {
  const place = target(page, press);
  if (press === "search") {
    await place.focus();
    return () => cdp.send("Input.insertText", { text: "" }).then(() => page.keyboard.press("8"));
  }
  if (how === "keys") {
    await place.focus();
    return () => page.keyboard.press("Enter");
  }
  await place.scrollIntoViewIfNeeded();
  const box = await place.boundingBox();
  if (!box) throw new Error(`Nothing to press for ${press}`);
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  if (how === "touch") return () => page.touchscreen.tap(point.x, point.y);
  await page.mouse.move(point.x, point.y);
  const button = { ...point, button: "left", clickCount: 1 } as const;
  return () =>
    Promise.all([
      cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", ...button }),
      cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", ...button }),
    ]);
}

async function close(page: Page, press: Press) {
  if (press !== "menu" && press !== "dialog" && press !== "select") return;
  await page.keyboard.press("Escape");
  const role = press === "select" ? "listbox" : press;
  // Some stay in the page after they close, only hidden.
  await page.getByRole(role).waitFor({ state: "hidden" });
}

async function play(
  browser: Browser,
  site: Site,
  scene: Scene,
  count: boolean,
  each: (press: Press, tab: { page: Page; cdp: CDPSession }, act: () => Promise<void>) => unknown,
) {
  const context = await browser.newContext({ ...scene.view, ...STILL });
  const { page, cdp, problems } = await openTab(context, site);
  await page.addInitScript(installProbe, { count, clock: "still", at: 0 } as const);
  await page.goto(`${site.url}workbench.html?rows=${scene.rows}`);
  await page.waitForFunction(
    (rows) => document.querySelectorAll("tbody tr").length === rows,
    scene.rows,
  );
  await page.evaluate(() => document.fonts.ready);
  for (const press of scene.presses) {
    // A browser sends itself mouse moves when things shift under the pointer, at no fixed moment, so
    // a desktop is counted without one.
    const how = scene.view === PHONE ? "touch" : count ? "keys" : "mouse";
    const go = await prepare(page, cdp, press, how);
    await cdp.send("HeapProfiler.collectGarbage");
    await page.evaluate(() => window.probe.quiet());
    await page.evaluate((name) => window.probe.arm(name), press);
    await each(press, { page, cdp }, async () => {
      await go();
      await page.evaluate(() => window.probe.result());
    });
    await close(page, press);
  }
  check(problems, scene.name);
  await context.close();
}

const COUNTS = ["rendered", "domWrites", "styles", "styled", "layouts"] as const;

async function counts(browser: Browser, site: Site) {
  const seen: Record<string, Counted> = {};
  for (const scene of SCENES) {
    await play(browser, site, scene, true, async (press, { page, cdp }, act) => {
      seen[`${scene.name}.${press}`] = await countWork(browser, page, cdp, async () => {
        await act();
        await page.evaluate(() => window.probe.quiet());
      });
    });
  }
  return seen;
}

export const interact: Part = {
  name: "interact",
  rounds: 5,
  async open(stage) {
    if (!stage.has("workbench")) return { sample: async () => ({}), close: async () => {} };
    const [site, named, browser] = await Promise.all([
      openSite(stage, ["workbench"]),
      openSite(stage, ["workbench"], { minify: false }),
      launch(),
    ]);
    let last: Record<string, Counted> = {};
    return {
      async sample(round) {
        const metrics: Sample = {};
        if (round < 2) {
          last = await counts(browser, named);
          for (const [name, counted] of Object.entries(last)) {
            for (const kind of COUNTS) metrics[`${name}.${kind}`] = exact(counted[kind]);
            metrics[`${name}.calls`] = calls(counted.calls);
          }
        }
        for (const scene of SCENES) {
          await play(browser, site, scene, false, async (press, { page, cdp }, act) => {
            await cdp.send("Emulation.setCPUThrottlingRate", { rate: 6 });
            const before = await totals(cdp);
            await act();
            const after = await totals(cdp);
            const { time, long } = await page.evaluate(() => window.probe.result());
            await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
            const at = `${scene.name}.${press}`;
            const work = minus(after, before);
            metrics[`${at}.paint`] = about(time, "ms", limiterOf(work));
            metrics[`${at}.cpu`] = about(work.task, "ms", limiterOf(work));
            metrics[`${at}.long-tasks`] = about(long, "ms");
          });
        }
        return metrics;
      },
      details: async () => ({ renders: mostRendered(last) }),
      close: async () => {
        await browser.close();
        await Promise.all([site.close(), named.close()]);
      },
    };
  },
};
