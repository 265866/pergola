import { expect, test } from "bun:test";
import { join } from "node:path";
import { getQuickJS } from "quickjs-emscripten";
import { isBuilt, PARTS } from "../../contract/parts";

/**
 * Runs the package in QuickJS, an engine with no window, document, timers, console or Intl, as an
 * app that renders its page on a server without Node or a browser does.
 */
const ROOT = join(import.meta.dir, "../..");

async function bundle(source: string): Promise<string> {
  const result = await Bun.build({
    entrypoints: ["/entry.tsx"],
    files: { "/entry.tsx": source },
    root: ROOT,
    target: "browser",
    format: "iife",
    minify: false,
    define: { "process.env.NODE_ENV": '"production"' },
  });
  const [output] = result.outputs;
  if (!output) throw new AggregateError(result.logs, "no bundle");
  return output.text();
}

async function run(code: string, read: string): Promise<unknown> {
  const engine = await getQuickJS();
  const context = engine.newContext();
  try {
    context.unwrapResult(context.evalCode(code, "bundle.js")).dispose();
    const handle = context.unwrapResult(context.evalCode(read));
    const value = context.dump(handle);
    handle.dispose();
    return value;
  } finally {
    context.dispose();
  }
}

test("the engine really has none of a browser's globals", async () => {
  const names = [
    "window",
    "document",
    "navigator",
    "localStorage",
    "Intl",
    "setTimeout",
    "console",
  ];
  const read = `[${names.map((name) => `typeof ${name}`).join(",")}].join()`;
  expect(await run("", read)).toBe(names.map(() => "undefined").join());
});

test("a server without anything answers polls", async () => {
  const code = await bundle(
    `import { answerPolls } from ${JSON.stringify(join(ROOT, "poll-server.ts"))};
     const answer = answerPolls();
     const ask = (data, ifNoneMatch) =>
       answer({ key: "a", data, ifNoneMatch, accept: "application/json-patch+json" });
     const rows = Array.from({ length: 50 }, (_, id) => ({ id, up: true }));
     const { ETag } = ask(rows, null).headers;
     const changed = rows.map((row) => (row.id === 7 ? { id: 7, up: false } : row));
     globalThis.result = [ask(rows, ETag).status, ask(changed, ETag).body].join(" ");`,
  );
  expect(await run(code, "globalThis.result")).toBe(
    '304 [{"op":"replace","path":"/7/up","value":false}]',
  );
});

/** React's own server renderer asks for these two while it loads. The library must not. */
const REACT_NEEDS = `globalThis.TextEncoder = class { encode(text) { return text; } };
  globalThis.MessageChannel = class { constructor() { this.port1 = {}; this.port2 = { postMessage() {} }; } };`;

test("a server without anything draws a page for a strict policy", async () => {
  const code = await bundle(
    `import { renderToString } from "react-dom/server";
     import { DataTable } from ${JSON.stringify(join(ROOT, "index.ts"))};
     import { strictMarkup } from ${JSON.stringify(join(ROOT, "page.ts"))};
     const columns = [{ id: "name", header: "Name", width: "50px", cell: (row) => row.name }];
     const table = <DataTable label="Items" columns={columns} rows={[{ name: "a" }]} rowKey={(row) => row.name} />;
     globalThis.result = strictMarkup(renderToString(table));`,
  );
  const result = await run(`${REACT_NEEDS}${code}`, "globalThis.result");
  expect(result).toMatchObject({
    markup: expect.stringContaining("data-pg-style"),
    script: expect.stringContaining("<script>"),
    hash: expect.stringMatching(/^'sha256-/),
  });
});

test("the whole package loads", async () => {
  const code = await bundle(
    `import * as pergola from ${JSON.stringify(join(ROOT, "index.ts"))};
     globalThis.names = Object.keys(pergola);`,
  );
  const names = await run(code, "names");
  expect(names).toContain("AppShell");
  expect(names).toContain("Combobox");
});

test("every built part renders to a string", async () => {
  const slugs: string[] = [];
  for (const part of PARTS) {
    if (await isBuilt(part)) slugs.push(part.slug);
  }
  const pages = slugs.map(
    (slug, index) =>
      `import page${index} from ${JSON.stringify(join(ROOT, "gallery/parts", `${slug}.tsx`))};`,
  );
  const code = await bundle(
    `import { renderToStaticMarkup } from "react-dom/server";
     import { PergolaProvider } from ${JSON.stringify(join(ROOT, "index.ts"))};
     ${pages.join("\n")}
     const pages = [${slugs.map((_, index) => `page${index}`).join(", ")}];
     globalThis.failures = [];
     globalThis.drawn = 0;
     for (const page of pages) for (const state of page.states) {
       try {
         const html = renderToStaticMarkup(
           <PergolaProvider now={() => 0}><state.Demo /></PergolaProvider>);
         globalThis.drawn += 1;
         if (/\\sstyle="[^"]*undefined/.test(html)) throw new Error("bad style");
       } catch (error) { failures.push(page.part + ", " + state.name + ": " + error.message); }
     }`,
  );
  const shimmed = `${REACT_NEEDS}${code}`;
  expect(await run(shimmed, "failures")).toEqual([]);
  expect(await run(shimmed, "drawn")).toBeGreaterThan(slugs.length);
});
