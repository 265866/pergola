import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { contrast, over } from "../../../src/theme/color";
import { cascade, readDeclarations, resolveColor } from "../../../src/theme/evaluate";

/** Contrast of the colors no theme can change. The theme check covers the rest. */
const css = readFileSync(join(import.meta.dir, "../../../theme.css"), "utf8");
const declarations = readDeclarations(css);

const read = (mode: "dark" | "light") => {
  const { values } = cascade(declarations, { choice: mode, system: mode });
  return (name: string) => resolveColor(`var(--pg-${name})`, mode, values);
};

const TEXT: [string, string][] = [
  ["on-danger", "danger-fill"],
  ["on-danger", "danger-fill-hover"],
  ["tooltip-text", "tooltip"],
  ["on-secondary", "secondary"],
  ["neutral-text", "page"],
];

const GRAPHICS: [string, string][] = [
  ["input-border", "page"],
  ["input-border", "surface"],
  ["input-border-hover", "page"],
  ["track-off", "page"],
  ["track-off", "surface"],
  ["thumb", "track-off"],
  ["focus", "page"],
  ["focus", "surface"],
  ["chart-ok", "page"],
  ["chart-failure", "page"],
  ["series-1", "page"],
  ["series-2", "page"],
  ["series-3", "page"],
  ["series-4", "page"],
  ["series-5", "page"],
  ["series-6", "page"],
  ["series-7", "page"],
  ["series-8", "page"],
  ["series-other", "page"],
];

describe.each(["dark", "light"] as const)("%s", (mode) => {
  const token = read(mode);
  test.each(TEXT)("%s on %s can be read", (ink, background) => {
    expect(contrast(token(ink), over(token(background), token("page")))).toBeGreaterThanOrEqual(
      4.5,
    );
  });
  test.each(GRAPHICS)("%s on %s can be seen", (ink, background) => {
    expect(contrast(token(ink), token(background))).toBeGreaterThanOrEqual(3);
  });
});

test("the dark page is pure black", () => {
  expect(read("dark")("page")).toMatchObject({ r: 0, g: 0, b: 0 });
});

test("every color in the file can be worked out in both modes", () => {
  const NOT_COLORS =
    /^--pg-(?:shadow|z-|font|fs-|lh-|space-|gutter|gap|radius|control|row|touch|sidebar|rail|strip|phone|banner|tabs|save|toast|sticky|bottom|ease|press|move)/;
  const names = new Set(
    declarations.map(({ name }) => name).filter((name) => !NOT_COLORS.test(name)),
  );
  expect(names.size).toBeGreaterThan(50);
  for (const mode of ["dark", "light"] as const) {
    const token = read(mode);
    for (const name of names) expect(token(name.slice(5)).a).toBeGreaterThanOrEqual(0);
  }
});
