import { beforeEach, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { themeInitFile, themeScript } from "../../../src/theme/script";
import { readChoice } from "../../../src/theme/store";

const root = document.documentElement;
const run = (text: string) => new Function(text)();
const shown = () => [root.getAttribute("data-theme"), root.getAttribute("data-pg-mode")];

describe("the script that runs before the first paint", () => {
  beforeEach(() => localStorage.clear());

  test.each([
    ["dark", ["dark", "dark"]],
    ["light", ["light", "light"]],
    ["white", ["light", "light"]],
    ['{"state":{"theme":"white"},"version":0}', ["light", "light"]],
    ['"dark"', ["dark", "dark"]],
  ])("reads %s", (stored, expected) => {
    localStorage.setItem("app.theme", stored);
    run(themeScript({ storageKey: "app.theme" }));
    expect(shown()).toEqual(expected);
  });

  test("falls back to the default for nothing and for nonsense", () => {
    run(themeScript({ defaultChoice: "dark" }));
    expect(shown()).toEqual(["dark", "dark"]);
    localStorage.setItem("pergola.theme", "darkish");
    run(themeScript({ defaultChoice: "light" }));
    expect(shown()).toEqual(["light", "light"]);
  });

  test("agrees with the store about every stored value", () => {
    for (const stored of ["dark", "system", "auto", "white", "", "darkish", '{"theme":"light"}']) {
      localStorage.setItem("pergola.theme", stored);
      run(themeScript({ defaultChoice: "dark" }));
      expect(shown()[0]).toBe(readChoice(stored) ?? "dark");
    }
  });

  test("a key cannot end the script tag", () => {
    expect(themeScript({ storageKey: "</script>" })).not.toContain("</script>");
  });

  test("the file is the generated one", () => {
    const file = readFileSync(join(import.meta.dir, "../../../theme-init.js"), "utf8");
    expect(file).toBe(themeInitFile());
  });
});
