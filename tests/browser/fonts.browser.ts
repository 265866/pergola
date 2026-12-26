import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import type { Page } from "playwright-core";
import { staticCss } from "../../tools/build-static";
import { galleryPages } from "./harness";

const open = galleryPages();

/** Where each piece of text is, in the order of the page. */
const places = (page: Page) =>
  page.evaluate(() => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const found: { text: string; top: number; height: number; width: number }[] = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const range = document.createRange();
      range.selectNodeContents(node);
      const { top, height, width } = range.getBoundingClientRect();
      if (width > 0 && node.textContent?.trim()) {
        found.push({ text: node.textContent, top, height, width });
      }
    }
    return found;
  });

const draw = async (page: Page, sans: string, mono: string) => {
  await page.evaluate(
    ([one, two]) => {
      document.documentElement.style.setProperty("--pg-font", one ?? "");
      document.documentElement.style.setProperty("--pg-font-mono", two ?? "");
    },
    [sans, mono],
  );
  return places(page);
};

describe("until the fonts have come", () => {
  for (const [part, state] of [
    ["Example", "Overview"],
    ["CodeText", undefined],
  ] as const) {
    for (const width of [1280, 390]) {
      test(`the system's font keeps every line of ${part} in its place at ${width}px`, async () => {
        const { page } = await open({ part, width, ...(state ? { state } : {}) });
        const real = await places(page);
        expect(real.length).toBeGreaterThan(20);
        const early = await draw(page, '"Inter Arial"', '"JetBrains Menlo"');
        const moved = early.filter(({ top, height }, index) => {
          const last = real[index];
          return !last || Math.abs(last.top - top) > 1 || Math.abs(last.height - height) > 1;
        });
        expect(moved).toEqual([]);
        const sum = (list: { width: number }[]) => list.reduce((all, one) => all + one.width, 0);
        expect(Math.abs(sum(early) / sum(real) - 1)).toBeLessThan(0.03);
      });
    }
  }
});

test("a callout and an error in plain English need no font for other letters", async () => {
  const { page } = await open({ part: "Callout" });
  const html = await page
    .locator(".pg-callout")
    .first()
    .evaluate((one) => one.outerHTML);
  const root = join(import.meta.dir, "../..");
  const [css, fonts] = [await staticCss(), await Bun.file(join(root, "fonts.css")).text()];
  const asked: string[] = [];
  await page.route("http://localhost/**", (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname.endsWith(".woff2")) {
      asked.push(pathname.replace(/-\w+\.woff2$/, ""));
      return route.fulfill({ path: join(root, pathname) });
    }
    const body = `<!doctype html><meta charset="utf-8"><style>${css}${fonts}</style>${html}`;
    return route.fulfill({ contentType: "text/html", body });
  });
  await page.goto("http://localhost/");
  await page.evaluate(() => document.fonts.ready);
  expect(asked).toEqual(["/fonts/inter-text"]);
});
