import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import { bundle } from "../../bundle";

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
  "/crumbs.tsx": `import { AppShell, Breadcrumbs, CodeBlock, Page } from ${from("index.ts")};
    Object.assign(globalThis, { parts: [AppShell, Breadcrumbs, CodeBlock, Page] });`,
  "/server.tsx": `import { renderToString } from "react-dom/server";
    import { Breadcrumbs, CodeBlock, Page } from ${from("index.ts")};
    const [items, actions] = [[{ label: "A" }], ["a", "b", "c", "d"].map((id) => ({ id, label: id }))];
    const said = { drawn: [], errors: [] };
    for (const page of [<Breadcrumbs items={items} />, <CodeBlock code="a" copy={false} />,
      <Breadcrumbs items={items} copy="a" />, <CodeBlock code="a" />, <Page title="A" actions={actions} />]) {
      try { said.drawn.push(renderToString(page)); } catch (error) { said.errors.push(error.message); }
    }
    globalThis.said = said;`,
  "/page.tsx": `import { DataTable, Page } from ${from("index.ts")};
    export const More = () => <Page title="B"><DataTable label="B" rows={[]} rowKey={() => ""} columns={[]} /></Page>;`,
};

async function build(options: {
  splitting?: boolean;
  conditions?: string[];
  entrypoints?: string[];
}): Promise<string[]> {
  return bundle({
    entrypoints: ["/app.tsx"],
    files: FILES,
    root: ROOT,
    target: "browser",
    define: { "process.env.NODE_ENV": '"production"' },
    ...options,
  });
}
const has = (scripts: readonly string[], text: string) =>
  scripts.filter((script) => script.includes(text)).length;
/** A word that only the open menu has, one of the toasts' guard, and one of the window to copy by hand. */
const PARTS = ["pg-menu-item-label", ":not(.pg-dialog, .pg-sidebar)", "pg-copy-value"];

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

  test("leaves the copy button out where nothing is copied, with the menu or without it", async () => {
    const pages = ["/crumbs.tsx"];
    const all = await build({ entrypoints: pages });
    expect([has(all, "pg-copy-value"), has(all, "pg-menu-item-label")]).toEqual([1, 1]);
    const noCopy = await build({ entrypoints: pages, conditions: ["pergola-no-copy"] });
    expect([has(noCopy, "pg-copy-value"), has(noCopy, "pg-menu-item-label")]).toEqual([0, 1]);
    const conditions = ["pergola-no-copy", "pergola-no-menu"];
    const neither = await build({ entrypoints: pages, conditions });
    expect([has(neither, "pg-copy"), has(neither, "pg-menu-item-label")]).toEqual([0, 0]);
    // A button of the app's own is there all the same.
    const own = await build({ entrypoints: ["/plain.tsx"], conditions });
    expect(has(own, "pg-copy-value")).toBe(1);
    const cut = await build({ splitting: true, conditions: [...conditions, "pergola-late"] });
    expect([has(cut, "pg-menu-item-label"), has(cut, ":not(.pg-dialog, .pg-sidebar)")]).toEqual([
      0, 1,
    ]);
  });

  test("a page that needs what was left out says so, on a server too", async () => {
    const [script = ""] = await build({
      entrypoints: ["/server.tsx"],
      conditions: ["pergola-no-copy", "pergola-no-menu"],
    });
    const said: { drawn: string[]; errors: string[] } = await new Function(
      `${script}; return globalThis.said;`,
    )();
    expect(said.drawn).toHaveLength(2);
    expect(said.errors).toHaveLength(3);
    expect(said.errors.slice(0, 2).every((error) => error.includes('"pergola-no-copy"'))).toBe(
      true,
    );
    expect(said.errors[2]).toContain('"pergola-no-menu"');
  });

  test("leaves the menu out for an app that has none", async () => {
    const scripts = await build({ conditions: ["pergola-no-menu"] });
    expect(has(scripts, "pg-menu-item-label")).toBe(0);
    expect(has(scripts, "pergola-no-menu")).toBe(1);
    expect(has(scripts, "pg-copy-value")).toBe(1);
  });
});
