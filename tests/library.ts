import { dirname, join } from "node:path";
import type { Files } from "../src/build/css";

const ROOT = join(import.meta.dir, "..");

/** The library's own files, as `pergola-css` reads them. */
export async function libraryFiles(): Promise<Files> {
  const files = new Map<string, string>();
  for (const glob of ["src/**/*.{ts,tsx,css}", "*.{ts,css}"]) {
    for await (const file of new Bun.Glob(glob).scan(ROOT)) {
      files.set(file, await Bun.file(join(ROOT, file)).text());
    }
  }
  return files;
}

/** A gallery page and the files it imports, written as an app's own. */
export async function galleryApp(slug: string): Promise<string[]> {
  const seen = new Map<string, string>();
  const read = async (file: string): Promise<void> => {
    const ends = [".tsx", ".ts", "/index.ts"];
    const paths = await Promise.all(
      ends.map(async (end) => ((await Bun.file(file + end).exists()) ? [file + end] : [])),
    );
    const [path = file] = paths.flat();
    if (seen.has(path)) return;
    const text = await Bun.file(path).text();
    seen.set(path, text.replace(/"(?:\.\.\/)+index"/g, '"pergola"'));
    for (const [, to = ""] of text.matchAll(/from "(\.[^"]+)"/g)) {
      if (!/^(?:\.\.\/)+index$/.test(to)) await read(join(dirname(path), to));
    }
  };
  await read(join(ROOT, "gallery/parts", slug));
  return [...seen.values()];
}
