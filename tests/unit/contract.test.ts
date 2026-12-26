import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { GROUPS, isBuilt, PARTS } from "../../contract/parts";
import * as pergola from "../../index";

const ROOT = join(import.meta.dir, "../..");
const contract = readFileSync(join(ROOT, "CONTRACT.md"), "utf8");

test("the first release has 67 parts, each once", () => {
  expect(PARTS).toHaveLength(67);
  expect(new Set(PARTS.map(({ name }) => name)).size).toBe(67);
  expect(new Set(PARTS.map(({ slug }) => slug)).size).toBe(67);
});

describe.each(PARTS.map((part) => [part.name, part] as const))("%s", (_, part) => {
  test("has its files, its exports, a gallery page and a section in the contract", async () => {
    for (const file of part.files) expect(existsSync(join(ROOT, "src", file))).toBe(true);
    for (const name of part.exports) expect(pergola).toHaveProperty(name);
    const page = join(ROOT, "gallery/parts", `${part.slug}.tsx`);
    expect(existsSync(page)).toBe(true);
    const { default: gallery } = await import(page);
    expect(gallery.part).toBe(part.slug);
    expect(gallery.states.length).toBeGreaterThan(0);
    expect(contract).toMatch(new RegExp(`^### ${part.name}( \\(built\\))?$`, "m"));
  });

  test("has a test once it is built", async () => {
    if (!(await isBuilt(part))) return;
    const base = join(ROOT, "tests/unit", GROUPS[part.group].folder, part.slug);
    expect(existsSync(`${base}.test.tsx`) || existsSync(`${base}.test.ts`)).toBe(true);
  });
});

test("every gallery page belongs to a part", () => {
  const slugs = new Set([...PARTS.map(({ slug }) => slug), "Example"]);
  const pages = readdirSync(join(ROOT, "gallery/parts")).map((file) => file.replace(".tsx", ""));
  expect(pages.filter((page) => !slugs.has(page))).toEqual([]);
});

test("every value the package exports belongs to a part or to the base", () => {
  const base = new Set([
    "DEFAULT_THEME_KEY",
    "PergolaProvider",
    "isLayerOpen",
    "openLayer",
    "themeScript",
    "useIsLayerOpen",
    "useLabels",
    "useLayer",
    "useNow",
    "useText",
  ]);
  const listed = new Set(PARTS.flatMap(({ exports }) => exports));
  const loose = Object.keys(pergola).filter(
    (name) => !listed.has(name) && !base.has(name) && !/^Icon[A-Z]/.test(name),
  );
  expect(loose).toEqual([]);
});
