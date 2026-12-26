import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { cp, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "../../..");
let work: string;

beforeAll(async () => {
  work = await mkdtemp(join(tmpdir(), "pergola-cli-"));
  await Bun.write(join(work, "src/app.tsx"), 'import { Button } from "pergola";\n');
});
afterAll(() => rm(work, { recursive: true, force: true }));

async function css(...words: string[]) {
  const child = Bun.spawn([process.execPath, join(ROOT, "css-cli.ts"), ...words], {
    cwd: work,
    stdout: "pipe",
    stderr: "pipe",
  });
  const [out, error] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ]);
  return { code: await child.exited, said: out + error };
}

describe("pergola-css", () => {
  test("takes absolute addresses for what it reads and writes", async () => {
    const target = join(work, "deep/out.css");
    expect(await css(join(work, "src"), "--out", target)).toMatchObject({ code: 0 });
    expect(await Bun.file(target).text()).toContain(".pg-button");
  });

  test("refuses a word it does not know, and writes nothing", async () => {
    for (const words of [
      ["src", "--out", "typo.css", "--chek"],
      ["src", "--out"],
      ["src", "--out", "--check"],
      ["--out", "typo.css"],
    ]) {
      const { code, said } = await css(...words);
      expect({ words, code }).toEqual({ words, code: 2 });
      expect(said).toContain("pergola-css <folder or file>");
    }
    expect(await Bun.file(join(work, "typo.css")).exists()).toBe(false);
  });

  test("says when a folder is not there", async () => {
    const { code, said } = await css("nowhere", "--out", "a.css");
    expect(code).not.toBe(0);
    expect(said).toContain("nowhere");
  });

  test("does not take a copy of the library among the app's files for the app", async () => {
    const copy = join(work, "copied/vendor/pergola");
    await mkdir(copy, { recursive: true });
    for (const part of [
      "src",
      "css-cli.ts",
      "index.ts",
      "styles.css",
      "layers.css",
      "theme.css",
      "base.css",
    ]) {
      await cp(join(ROOT, part), join(copy, part), { recursive: true });
    }
    await Bun.write(join(work, "copied/app.tsx"), 'import { Button } from "pergola";\n');
    const child = Bun.spawn(
      [process.execPath, join(copy, "css-cli.ts"), "copied", "--out", "copied/app.css"],
      {
        cwd: work,
        stdout: "ignore",
        stderr: "inherit",
      },
    );
    expect(await child.exited).toBe(0);
    const text = await Bun.file(join(work, "copied/app.css")).text();
    expect(text).toContain(".pg-button");
    expect(text).not.toContain(".pg-table");
  });
});
