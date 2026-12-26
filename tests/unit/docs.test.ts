import { expect, test } from "bun:test";
import { join } from "node:path";
import pkg from "../../package.json";

const ROOT = join(import.meta.dir, "../..");
const read = (file: string) => Bun.file(join(ROOT, file)).text();

test("no guide tells anyone to run a name that nobody owns on npm", async () => {
  const names = Object.keys(pkg.bin).join("|");
  for (const file of ["README.md", "LOADING.md", "css-cli.ts", "theme-check-cli.ts"]) {
    // bunx asks npm for a package of that name when it finds none here.
    expect({
      file,
      found: (await read(file)).match(new RegExp(`(?:bunx|npx) (?:${names})`, "g")),
    }).toEqual({
      file,
      found: null,
    });
  }
});

test("the version is the same everywhere it is written", async () => {
  const [readme, changelog] = await Promise.all([read("README.md"), read("CHANGELOG.md")]);
  expect(pkg.version).toMatch(/^\d+\.\d+\.\d+$/);
  expect(readme).toContain(`github:265866/pergola#v${pkg.version}`);
  expect(changelog).toMatch(
    new RegExp(`^## ${pkg.version.replaceAll(".", "\\.")} - \\d{4}-\\d\\d-\\d\\d$`, "m"),
  );
  expect(readme).not.toMatch(/being built|no code yet/);
});
