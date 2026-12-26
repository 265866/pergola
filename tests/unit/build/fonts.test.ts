import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "../../..");

test("a font that changes gets another name, so a server may keep the old one for good", () => {
  const files = readdirSync(join(ROOT, "fonts")).sort();
  const styles = readFileSync(join(ROOT, "fonts.css"), "utf8");
  const named = [...styles.matchAll(/url\("\.\/fonts\/([^"]+)"\)/g)].map(([, name = ""]) => name);
  expect(files).toHaveLength(4);
  expect(named.sort()).toEqual(files);
  for (const file of files) {
    const data = readFileSync(join(ROOT, "fonts", file));
    expect(file).toEndWith(`-${createHash("sha256").update(data).digest("hex").slice(0, 8)}.woff2`);
  }
});
