import { expect, test } from "bun:test";
import { join } from "node:path";

/** The compiler only checks what the stand-in app imports. */
test("the stand-in app imports every entry a page or its server may use", async () => {
  const root = join(import.meta.dir, "../../..");
  const { exports } = await Bun.file(join(root, "package.json")).json();
  const app = await Bun.file(join(root, "tests/fixtures/consumers/app.tsx")).text();
  const missing = Object.entries(exports as Record<string, string>)
    // The theme check is a tool that reads files, and needs the types of Node.
    .filter(([entry, file]) => /\.tsx?$/.test(file) && entry !== "./theme-check")
    .map(([entry]) => `pergola${entry.slice(1)}`)
    .filter((entry) => !app.includes(`from "${entry}"`));
  expect(missing).toEqual([]);
});
