import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { isBuilt, PARTS } from "../../../contract/parts";
import { PergolaProvider } from "../../../index";
import { classesFor, cssFor, trimCss } from "../../../src/build/css";
import { galleryApp, libraryFiles } from "../../library";

const library = await libraryFiles();
const of = (...app: string[]) => cssFor(library, app);

describe("trimCss", () => {
  const only = (css: string, ...classes: string[]) =>
    trimCss(css, new Set(classes)).replace(/\s+/g, " ").trim();

  test("keeps what may match, and drops what asks for an unused class", () => {
    expect(only(".pg-a { top: 0; } .pg-b { top: 1px; }", "pg-a")).toBe(".pg-a { top: 0; }");
    expect(only(".pg-a, .pg-b > .pg-a { top: 0; }", "pg-a")).toBe(".pg-a { top: 0; }");
    expect(only(".pg-a:not(.pg-b) { top: 0; }", "pg-a")).toBe(".pg-a:not(.pg-b) { top: 0; }");
    expect(only(".pg-a:has(> .pg-b:not(.pg-c)) .pg-d { top: 0; }", "pg-a")).toBe("");
    expect(only(":where(.pg-b) > :is(a, .pg-a) { top: 0; }", "pg-a")).toBe("");
    expect(only(":is(.pg-b, .pg-a) { top: 0; }", "pg-a")).toBe(":is(.pg-b, .pg-a) { top: 0; }");
    expect(only(".pg-a:has(.pg-b, a) { top: 0; }", "pg-a")).not.toBe("");
    expect(only(':where([class^="pg-"], a) { top: 0; }')).not.toBe("");
  });

  test("goes into blocks and nested rules, and leaves no empty ones", () => {
    const css = `@layer theme, pergola;
      @layer pergola {
        /* A } in a comment. */
        .pg-a { top: 0; .pg-b { left: 0 } .pg-c { right: 0 } }
        @media (width > 1px) { .pg-c { top: 0; } }
        .pg-b::before { content: "};"; }
      }
      @keyframes pg-turn { to { rotate: 1turn; } }`;
    expect(only(css, "pg-a", "pg-b")).toBe(
      '@layer theme, pergola; @layer pergola { .pg-a { top: 0; .pg-b { left: 0; } } .pg-b::before { content: "};"; } } @keyframes pg-turn { to { rotate: 1turn; } }',
    );
  });
});

describe("cssFor", () => {
  test("follows an import to the styles of all it draws", () => {
    const css = of('import { Button, type SelectOption } from "pergola";');
    expect(css).toContain(".pg-button");
    expect(css).toContain(".pg-spinner");
    expect(css).toContain("--pg-accent:");
    expect(css).not.toContain(".pg-dialog");
    expect(css).not.toContain(".pg-select");
    expect(css.trimStart()).toStartWith("@layer theme, base, components, pergola, utilities;");
  });

  test("has the styles of what the library itself fetches later", () => {
    const page = of('import { Page } from "pergola";');
    expect(page).toContain(".pg-menu-item");
    expect(page).toContain(".pg-popup-outside");
    expect(of('import { CopyButton } from "pergola";')).toContain(".pg-dialog-footer");
  });

  test("reads names over several lines, renamed ones, and classes in plain markup", () => {
    expect(of('import {\n  Page,\n  Dialog as Box,\n} from "pergola";')).toContain(".pg-dialog");
    expect(of('<a class="pg-cover">')).toContain(".pg-cover");
    expect(of('<a class="pg-cover">')).not.toContain(".pg-button");
  });

  test("a whole import keeps everything", () => {
    const all = of('import * as pergola from "pergola";');
    expect(all).toContain(".pg-table");
    expect(all).toContain(".pg-dialog");
    expect(of('const parts = await import("pergola");')).toBe(all);
  });

  /** Ways to write an import that a pattern for one of them would miss. Too much is fine, too little is not. */
  test.each([
    ["two on one line", 'import {useState} from "react"; import {DataTable} from "pergola";'],
    ["without spaces", 'import{DataTable}from"pergola"'],
    ["a type without the word", 'import { DataTable, DataTableProps } from "pergola";'],
    [
      "a comment inside",
      'import {\n  // The one table.\n  DataTable, /* and */\n} from "pergola";',
    ],
    [
      "after a line without a semicolon",
      'export const a = { b: 1 }\nimport { DataTable } from "pergola"',
    ],
    ["another name", 'import { DataTable as Grid } from "pergola";'],
    ["a namespace", 'import * as pergola from "pergola";\nconst Grid = pergola.DataTable;'],
    ["require", 'const { DataTable } = require("pergola");'],
    ["passed on", 'export { DataTable } from "pergola";'],
    ["all passed on", 'export * from "pergola";'],
    ["all passed on with a comment", 'export * /* UI */ from "pergola";'],
    [
      "comments all over",
      'export * // ours\n as /* a */ ui /**/ from // here\n /* b */ "pergola";',
    ],
    ["a comment in a call", 'const ui = await import(/* webpackPrefetch: true */ "pergola");'],
    ["later", 'const { DataTable } = await import("pergola");'],
    ["single quotes", "import { DataTable } from 'pergola'"],
  ])("finds the table through %s", (_, text) => {
    expect(of(text)).toContain(".pg-table");
  });

  test.each([
    ["in a comment", '/*\nimport { Buton } from "pergola";\n*/\nimport { Button } from "pergola";'],
    [
      "in a string",
      'const old = `\nimport { Buton } from "pergola";\n`;\nimport { Button } from "pergola";',
    ],
    ["of a type", 'import { type PageProps, Button } from "pergola";'],
  ])("a name it does not know %s stops nothing", (_, text) => {
    expect(of(text)).toContain(".pg-button");
  });

  test("a file that does not use the library keeps nothing of it", () => {
    expect(of('import { DataTable, Page } from "elsewhere";')).not.toContain(".pg-table");
  });
});

test("no rule of the library is for a class that nothing draws", () => {
  const all = new Set(
    [...library]
      .filter(([file]) => /\.tsx?$/.test(file))
      .flatMap(([, text]) => [...(text.match(/\bpg-[\w-]+/g) ?? [])]),
  );
  const count = (css: string) => css.match(/\.pg-[\w-]+/g)?.length;
  const whole = [...library].filter(([file]) => /^src\/.*\.css$|^base\.css$/.test(file));
  for (const [file, css] of whole) {
    const plain = trimCss(css, new Set(css.match(/\bpg-[\w-]+/g)));
    expect({ file, classes: count(trimCss(css, all)) }).toEqual({ file, classes: count(plain) });
  }
});

test("every class a part draws is among those found from its imports", async () => {
  for (const part of PARTS) {
    if (!(await isBuilt(part))) continue;
    const found = classesFor(library, await galleryApp(part.slug));
    const { default: page } = await import(`../../../gallery/parts/${part.slug}.tsx`);
    for (const { Demo } of page.states) {
      const html = renderToStaticMarkup(
        createElement(PergolaProvider, { now: () => 0 }, createElement(Demo)),
      );
      const missing = (html.match(/\bpg-[\w-]+(?=[ "])/g) ?? []).filter((name) => !found.has(name));
      expect({ part: part.slug, missing }).toEqual({ part: part.slug, missing: [] });
    }
  }
});
