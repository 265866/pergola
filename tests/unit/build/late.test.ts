import { describe, expect, test } from "bun:test";
import { join } from "node:path";

/**
 * What a build with Bun makes of the parts that others fetch late. Bun cuts a script up for every `import()`, and
 * wraps what it reaches when it may not. So an app has all of it from the start, unless it asks for it later.
 */
const ROOT = join(import.meta.dir, "../../..");
const from = (path: string) => JSON.stringify(join(ROOT, path));
/** An app that runs React by itself, and has a page of its own that it fetches. */
const FILES = {
  "/react.ts": `import * as react from "react"; import * as client from "react-dom/client";
    Object.assign(globalThis, { react, client });`,
  "/app.tsx": `import { createRoot } from "react-dom/client";
    import { AppShell, CopyButton, Page, ToastHost } from ${from("index.ts")};
    Object.assign(globalThis, { more: () => import("/page.tsx") });
    createRoot(document.body).render(
      <AppShell brand="Lookout" currentPath="/"><Page title="A"><CopyButton value="a" /></Page><ToastHost /></AppShell>);`,
  "/plain.tsx": `import { AppShell, CopyButton, Page, ToastHost } from ${from("index.ts")};
    Object.assign(globalThis, { parts: [AppShell, CopyButton, Page, ToastHost] });`,
  "/page.tsx": `import { DataTable, Page } from ${from("index.ts")};
    export const More = () => <Page title="B"><DataTable label="B" rows={[]} rowKey={() => ""} columns={[]} /></Page>;`,
};

async function build(options: {
  splitting?: boolean;
  conditions?: string[];
  entrypoints?: string[];
}): Promise<string[]> {
  const { outputs } = await Bun.build({
    entrypoints: ["/app.tsx"],
    files: FILES,
    root: ROOT,
    target: "browser",
    define: { "process.env.NODE_ENV": '"production"' },
    ...options,
  });
  return Promise.all(outputs.map((output) => output.text()));
}
const has = (scripts: readonly string[], text: string) =>
  scripts.filter((script) => script.includes(text)).length;
/** A line that only the open menu has, one of the toasts' guard, and one of the window to copy by hand. */
const PARTS = ["pg-menu-item-label", "max-height:calc(", "pg-copy-value"];

describe("a build with Bun", () => {
  test("in one script has every part, and wraps none of them", async () => {
    const scripts = await build({ entrypoints: ["/plain.tsx"] });
    expect(scripts).toHaveLength(1);
    for (const part of PARTS) expect([part, has(scripts, part)]).toEqual([part, 1]);
    const wrapped = [...(scripts[0] ?? "").matchAll(/^var (init_\w+) = __esm/gm)];
    expect(
      wrapped.map(([, name]) => name).filter((name) => !name?.startsWith("init_react")),
    ).toEqual([]);
  });

  test("with splitting makes files for the app's own reasons alone", async () => {
    const entrypoints = ["/react.ts", "/app.tsx"];
    // Both entries, the page, and two or three files that they share. 0.1.3 made fifteen of them with Bun 1.3.
    const shared = await build({ splitting: true, entrypoints });
    const late = await build({ splitting: true, entrypoints, conditions: ["pergola-late"] });
    expect(shared.length).toBeLessThanOrEqual(6);
    expect(late.length).toBeGreaterThan(shared.length);
    for (const part of PARTS) expect([part, has(shared, part)]).toEqual([part, 1]);
  });

  test("fetches the parts later when it is told to", async () => {
    const scripts = await build({ splitting: true, conditions: ["pergola-late"] });
    const first = scripts.filter((script) => script.includes("createRoot(document.body)"));
    expect(first).toHaveLength(1);
    for (const part of PARTS) {
      expect([part, has(scripts, part), has(first, part)]).toEqual([part, 1, 0]);
    }
  });

  test("leaves the menu out for an app that has none", async () => {
    const scripts = await build({ conditions: ["pergola-no-menu"] });
    expect(has(scripts, "pg-menu-item-label")).toBe(0);
    expect(has(scripts, "pergola-no-menu")).toBe(1);
    expect(has(scripts, "pg-copy-value")).toBe(1);
  });
});
