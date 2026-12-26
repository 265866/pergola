import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { NEAR_STATUS, THEME_PAIRS } from "../../../src/theme/check";
import { type Color, colorDistance, contrast, parseColor } from "../../../src/theme/color";
import { checkTheme, type ThemeRule } from "../../../theme-check";

const color = (text: string): Color => {
  const parsed = parseColor(text);
  if (!parsed) throw new Error(text);
  return parsed;
};
const ratio = (ink: string, background: string) =>
  Math.round(contrast(color(ink), color(background)) * 10) / 10;
const errors = (css: string): ThemeRule[] => checkTheme(css).errors.map(({ rule }) => rule);
const warnings = (css: string): ThemeRule[] => checkTheme(css).warnings.map(({ rule }) => rule);

describe("the colors measured for the design", () => {
  test.each([
    ["#8b7dff", "#000000", 6.5],
    ["#8b7dff", "#ffffff", 3.2],
    ["#5b45d6", "#ffffff", 6.4],
    ["#7db1ff", "#000000", 9.6],
    ["#1f5fbf", "#ffffff", 6.1],
    ["#f68fd5", "#171717", 8.4],
    ["#f2a65a", "#000000", 10.4],
    ["#9a4f00", "#ffffff", 6],
  ])("%s on %s is %d:1", (ink, background, expected) => {
    expect(ratio(ink, background)).toBe(expected);
  });

  test("the light pink is 6.0:1 on a selected row of its own theme", () => {
    const css = ":root { --pg-accent: #913378; --pg-page: #faf9f5; }";
    const row = checkTheme(css).measures.find(
      ({ mode, pair }) => mode === "light" && pair === "accent on a selected row",
    );
    expect(row?.ratio).toBeCloseTo(6, 1);
  });
});

describe("themes that pass", () => {
  test("the base theme", () => {
    expect(checkTheme("")).toMatchObject({ ok: true, errors: [], warnings: [] });
  });

  const folder = join(import.meta.dir, "../../../gallery/themes");
  test.each(readdirSync(folder))("the sample theme %s", (file) => {
    const report = checkTheme(readFileSync(join(folder, file), "utf8"));
    expect(report.errors).toEqual([]);
    expect(report.warnings).toEqual([]);
  });

  test.each(["#faf9f5", "#f7f8fc", "#f8f7fc"])("the tinted light page %s", (page) => {
    expect(errors(`:root { --pg-page: light-dark(${page}, #000); }`)).toEqual([]);
  });

  test("every pair is measured in both modes", () => {
    expect(checkTheme("").measures).toHaveLength(THEME_PAIRS.length * 2);
  });
});

describe("themes that fail", () => {
  test("an accent too light for a white page", () => {
    expect(errors(":root { --pg-accent: #8b7dff; --pg-on-accent: #000; }")).toContain(
      "accent-contrast",
    );
  });

  test("a secondary that is too faint", () => {
    expect(errors(":root { --pg-secondary: #555555; }")).toContain("secondary-contrast");
  });

  test("text on the accent", () => {
    const css = ":root { --pg-accent: light-dark(#1f5fbf, #7db1ff); --pg-on-accent: #fff; }";
    const report = checkTheme(css);
    expect(report.errors.map(({ mode }) => mode)).toContain("dark");
    expect(report.errors.every(({ rule }) => rule === "accent-contrast")).toBe(true);
  });

  test("a light page that status text cannot be read on", () => {
    expect(errors(":root { --pg-page: light-dark(#c9b98f, #000); }")).toContain("status-contrast");
  });

  test("a dark page that is not pure black", () => {
    expect(errors(":root { --pg-page: light-dark(#fff, #0a0a0a); }")).toContain("dark-page");
  });

  test("a variable that is fixed, and one that does not exist", () => {
    expect(errors(":root { --pg-radius: 12px; }")).toEqual(["fixed-token"]);
    expect(errors(":root { --pg-acent: red; }")).toEqual(["unknown-token"]);
  });

  test("a color it cannot read, and a circle", () => {
    expect(errors(":root { --pg-accent: rebeccapurple; }")).toContain("unreadable");
    expect(
      errors(":root { --pg-accent: var(--pg-secondary); --pg-secondary: var(--pg-accent); }"),
    ).toContain("unreadable");
  });

  test("variables in a layer that loses to Pergola", () => {
    expect(errors("@layer base { :root { --pg-accent: #1f5fbf; } }")).toContain("lost-to-layer");
  });
});

describe("warnings", () => {
  test("an accent that looks like a status color", () => {
    const report = checkTheme(":root { --pg-accent: light-dark(#9a4f00, #f2a65a); }");
    expect(report.ok).toBe(true);
    expect(report.warnings.some(({ message }) => message.includes("warning color"))).toBe(true);
  });

  test("the sample accents are clear of every status color", () => {
    for (const accent of ["#8b7dff", "#7db1ff", "#f68fd5"]) {
      for (const status of ["#10b981", "#f59e0b", "#c65746"]) {
        expect(colorDistance(color(accent), color(status))).toBeGreaterThan(NEAR_STATUS);
      }
    }
  });

  test("a color set only for the explicit choice", () => {
    expect(warnings(':root[data-theme="dark"] { --pg-accent: #7db1ff; }')).toContain(
      "auto-differs",
    );
  });

  test("a color set below the root", () => {
    expect(warnings(".page { --pg-page: #ffffff; }")).toEqual(["not-checked"]);
    expect(warnings("@media (max-width: 768px) { :root { --pg-accent: #000; } }")).toEqual([
      "not-checked",
    ]);
  });
});

describe("ways to write a theme", () => {
  const accents = (css: string) => {
    const { measures } = checkTheme(css);
    const find = (mode: string) =>
      measures.find((one) => one.mode === mode && one.pair === "accent on the page")?.ink;
    return { dark: find("dark"), light: find("light") };
  };
  const expected = { dark: "#7db1ff", light: "#1f5fbf" };

  test.each([
    ["light-dark()", ":root { --pg-accent: light-dark(#1f5fbf, #7db1ff); }"],
    [
      "attribute and media",
      `/* a { comment } */
       :root { --pg-accent: #1f5fbf; }
       @media (prefers-color-scheme: dark) {
         :root:not([data-theme="light"]) { --pg-accent: #7db1ff; }
       }
       :root[data-theme="dark"] { --pg-accent: #7db1ff }`,
    ],
    [
      "nesting",
      `html {
         --pg-accent: #1f5fbf;
         &[data-theme="dark"] { --pg-accent: #7db1ff; }
         @media (prefers-color-scheme: dark) {
           &:not([data-theme="light"]) { --pg-accent: #7db1ff; }
         }
       }`,
    ],
    [
      "other notations",
      ":root { --pg-accent: light-dark(rgb(31 95 191), rgba(125, 177, 255, 1)); }",
    ],
    [
      "a variable of the app's",
      ":root { --pg-accent: light-dark(var(--brand, #1f5fbf), var(--brand-dark, #7db1ff)); }",
    ],
  ])("%s", (_, css) => {
    expect(accents(css)).toEqual(expected);
  });

  test("oklch, hsl and color-mix", () => {
    expect(parseColor("oklch(1 0 0)")).toMatchObject({ a: 1 });
    const white = color("oklch(100% 0 0)");
    expect(white.r).toBeCloseTo(1, 3);
    expect(color("hsl(0 100% 50%)")).toEqual({ r: 1, g: 0, b: 0, a: 1 });
    const css = ":root { --pg-accent: color-mix(in srgb, #000000 50%, #000000); }";
    expect(accents(css).light).toBe("#000000");
  });
});

test("the command says what is wrong and fails", async () => {
  const run = async (css: string) => {
    const file = join(process.env.TMPDIR ?? "/tmp", `pergola-theme-${crypto.randomUUID()}.css`);
    await Bun.write(file, css);
    const cli = join(import.meta.dir, "../../../theme-check-cli.ts");
    const child = Bun.spawnSync([process.execPath, cli, file]);
    await Bun.file(file).delete();
    return { code: child.exitCode, text: `${child.stdout}${child.stderr}` };
  };
  const good = await run(":root { --pg-accent: light-dark(#1f5fbf, #7db1ff); }");
  expect(good).toMatchObject({ code: 0 });
  const bad = await run(":root { --pg-page: #111; }");
  expect(bad.code).toBe(1);
  expect(bad.text).toContain("must be #000000");
});
