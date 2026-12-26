import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Browser } from "playwright-core";
import { over, parseColor, toHex } from "../../src/theme/color";
import { cascade, readDeclarations, resolveColor } from "../../src/theme/evaluate";
import { galleryPages, launch } from "./harness";

const ROOT = join(import.meta.dir, "../..");
const open = galleryPages();

/** The theme check works colors out by itself. A real browser must agree with it. */
describe.each([
  "base",
  ...readdirSync(join(ROOT, "gallery/themes")).map((file) => file.slice(0, -4)),
])("the %s theme", (theme) => {
  test.each(["dark", "light"] as const)("%s colors match a browser's", async (mode) => {
    const app =
      theme === "base" ? "" : readFileSync(join(ROOT, `gallery/themes/${theme}.css`), "utf8");
    const css = readFileSync(join(ROOT, "theme.css"), "utf8");
    const { values } = cascade([...readDeclarations(css), ...readDeclarations(app)], {
      choice: "auto",
      system: mode,
    });
    const { page } = await open({ part: "Button", theme, mode });
    const names = [...values.keys()].filter((name) => {
      try {
        resolveColor(`var(${name})`, mode, values);
        return true;
      } catch {
        return false;
      }
    });
    expect(names.length).toBeGreaterThan(60);
    const drawn = await page.evaluate((list) => {
      const probe = document.createElement("i");
      document.body.append(probe);
      const canvas = document
        .createElement("canvas")
        .getContext("2d", { willReadFrequently: true });
      return list.map((name) => {
        probe.style.color = `var(${name})`;
        if (!canvas) return [];
        canvas.fillStyle = "#808080";
        canvas.fillRect(0, 0, 1, 1);
        canvas.fillStyle = getComputedStyle(probe).color;
        canvas.fillRect(0, 0, 1, 1);
        return [...canvas.getImageData(0, 0, 1, 1).data.slice(0, 3)];
      });
    }, names);
    const gray = parseColor("#808080");
    if (!gray) throw new Error("no gray");
    const off = names.filter((name, index) => {
      const solid = toHex(over(resolveColor(`var(${name})`, mode, values), gray));
      const expected = solid.match(/[0-9a-f]{2}/g)?.map((pair) => Number.parseInt(pair, 16)) ?? [];
      return expected.some((channel, at) => Math.abs(channel - (drawn[index]?.[at] ?? -99)) > 1);
    });
    expect(off).toEqual([]);
  });
});

test("the choice is on the page before anything is drawn, and beats the system", async () => {
  const { page } = await open({ part: "ThemeSwitch", mode: "light" });
  await page.getByRole("radio", { name: "Dark" }).first().check();
  await page.reload();
  const background = () =>
    page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  expect(await background()).toBe("rgb(0, 0, 0)");
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe("dark");
});

describe("beside Tailwind", () => {
  let browser: Browser;
  beforeAll(async () => {
    browser = await launch();
  });
  afterAll(() => browser.close());

  test("the app's utilities win, and its reset loses", async () => {
    const build = await Bun.build({
      entrypoints: ["/app.css"],
      files: {
        "/app.css": `@import ${JSON.stringify(join(ROOT, "layers.css"))};
          @import "/tailwind.css";
          @import ${JSON.stringify(join(ROOT, "styles.css"))};`,
        "/tailwind.css": `@layer theme, base, components, utilities;
          @layer base { *, ::before { margin: 0; padding: 0; border: 0 solid; } button { background: none } }
          @layer utilities { .mt-5 { margin-top: 20px } .w-full { width: 100% } }`,
      },
    });
    const css = await build.outputs[0]?.text();
    const page = await browser.newPage();
    await page.setContent(
      `<style>${css}</style><button class="pg-button mt-5 w-full">Save</button>`,
    );
    const style = await page.locator("button").evaluate((element) => {
      const { marginTop, paddingLeft, borderTopWidth, width } = getComputedStyle(element);
      return { marginTop, paddingLeft, borderTopWidth, full: Number.parseFloat(width) > 1000 };
    });
    expect(style).toEqual({
      marginTop: "20px",
      paddingLeft: "12px",
      borderTopWidth: "1px",
      full: true,
    });
  });
});
