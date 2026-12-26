#!/usr/bin/env bun
import { readdir, stat } from "node:fs/promises";
import { join, relative } from "node:path";
import { cssFor } from "./src/build/css";

const HELP = `Writes the part of Pergola's styles that an app uses.

  pergola-css <folder or file>... --out <file> [--check]

It reads the app's files for what they import from "pergola" and for "pg-" classes. Import the file it
writes instead of "pergola/styles.css", and run it before each build. With --check it writes nothing,
and fails when the file is out of date.`;

const READ = /\.(?:[cm]?[jt]sx?|html?|css|vue|svelte|astro|mdx?|rs|py|go|rb|php)$/;
const SKIPPED = new Set(["node_modules", ".git", "dist", "build", "target"]);

async function read(path: string, skip?: string): Promise<[string, string][]> {
  if (!(await stat(path)).isDirectory()) return [[path, await Bun.file(path).text()]];
  const found: [string, string][] = [];
  for (const entry of await readdir(path, { withFileTypes: true })) {
    const inside = join(path, entry.name);
    if (inside === skip || SKIPPED.has(entry.name)) continue;
    if (entry.isDirectory() || READ.test(entry.name)) found.push(...(await read(inside, skip)));
  }
  return found;
}

const words = process.argv.slice(2);
const outAt = words.indexOf("--out");
const out = outAt === -1 ? undefined : words[outAt + 1];
const isCheck = words.includes("--check");
const sources = words.filter((word, index) => !word.startsWith("--") && index !== outAt + 1);
if (!out || sources.length === 0) {
  console.error(HELP);
  process.exit(2);
}

const own = join(import.meta.dir, "src");
const roots = ["index.ts", "styles.css", "layers.css", "theme.css", "base.css"];
const library = new Map<string, string>(
  (
    await Promise.all(
      [own, ...roots.map((name) => join(import.meta.dir, name))].map((one) => read(one)),
    )
  )
    .flat()
    .map(([path, text]) => [relative(import.meta.dir, path).replaceAll("\\", "/"), text]),
);
const target = join(process.cwd(), out);
const app = (
  await Promise.all(sources.map((one) => read(join(process.cwd(), one), target)))
).flat();
const css = `/* Written by pergola-css. */\n${cssFor(
  library,
  app.map(([, text]) => text),
)}`;
const file = Bun.file(target);
const same = (await file.exists()) && (await file.text()) === css;
if (isCheck) {
  if (!same) console.error(`${out} is out of date. Run pergola-css again.`);
  process.exit(same ? 0 : 1);
}
if (!same) await Bun.write(target, css);
console.log(
  `${out}: ${(css.length / 1024).toFixed(0)} KB of styles, before the build shrinks them.`,
);
