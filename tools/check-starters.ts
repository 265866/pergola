import { cp, mkdir, mkdtemp, readdir, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Browser } from "playwright-core";
import { launch } from "../tests/browser/harness";
import { pack, ROOT, run } from "./pack";

/**
 * Two brand new apps, as `bun init --react` and `create-vite --template react-ts` make them, with their own
 * compiler settings and scripts. Each gets the library from the archive that GitHub would make, does
 * what the README says, is checked and built, and is opened in a browser. Bun's development server
 * loads modules in its own way, so it is opened too. Everything else is linked from this repository, and
 * nothing is downloaded.
 */
const STARTERS = join(ROOT, "tests/fixtures/starters");
const TSC = join(ROOT, "node_modules/typescript/bin/tsc");
const VITE = join(ROOT, "node_modules/vite/bin/vite.js");
const bun = process.execPath;

/** Starts a server, waits for the address it prints, and gives that. */
async function serve(command: string[], cwd: string, env: Record<string, string>) {
  const child = Bun.spawn(command, {
    cwd,
    env: { ...process.env, FORCE_COLOR: "0", ...env },
    stdout: "pipe",
    stderr: "pipe",
  });
  let said = "";
  const url = await (async () => {
    for await (const part of child.stdout) {
      said += Bun.stripANSI(new TextDecoder().decode(part));
      const [found] = /http:\/\/[\w.]+:\d+\//.exec(said) ?? [];
      if (found) return found;
    }
    throw new Error(`${command.join(" ")} gave no address\n${said}`);
  })();
  return { url, stop: () => child.kill() };
}

async function opens(browser: Browser, url: string, what: string): Promise<void> {
  const page = await browser.newPage();
  const problems: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning") problems.push(message.text());
  });
  page.on("pageerror", (error) => problems.push(error.message));
  await page.goto(url);
  await page
    .locator("tbody tr")
    .nth(69)
    .waitFor({ state: "attached", timeout: 10_000 })
    .catch(() => problems.push("The table never came"));
  const brand = await page.getByText("Lookout").count();
  if (brand === 0) problems.push("There is no shell");
  await page.close();
  // The page has no icon, and every browser asks for one.
  const real = problems.filter((text) => !text.includes("favicon"));
  if (real.length > 0) throw new Error(`${what} is broken: ${real.join("\n")}`);
  console.log(`ok   ${what}`);
}

const work = await mkdtemp(join(tmpdir(), "pergola-starters-"));
const browser = await launch();
const failures: string[] = [];
/** One broken step does not hide the next. */
const step = async (act: () => Promise<unknown>) => {
  await act().catch((error: unknown) =>
    failures.push(error instanceof Error ? error.message : `${error}`),
  );
};
try {
  const archive = await pack(work);
  const installed = await readdir(join(ROOT, "node_modules"));
  const make = async (name: string) => {
    const app = join(work, name);
    await cp(join(STARTERS, name), app, { recursive: true });
    const modules = join(app, "node_modules");
    await mkdir(modules);
    await Promise.all(
      installed
        .filter((one) => !one.startsWith("."))
        .map((one) => symlink(join(ROOT, "node_modules", one), join(modules, one))),
    );
    await run(["tar", "-xzf", archive, "-C", modules], work);
    return app;
  };
  const [bunApp, viteApp] = await Promise.all([make("bun"), make("vite")]);
  const quiet = async (what: string, command: string[], cwd: string) => {
    const { out, error } = await run(command, cwd, { FORCE_COLOR: "0" });
    const warnings = `${out}\n${error}`.split("\n").filter((line) => /warn|deprecated/i.test(line));
    if (warnings.length > 0) throw new Error(`${what} warns: ${warnings.join("\n")}`);
    console.log(`ok   ${what}`);
  };
  const { scripts } = await Bun.file(join(bunApp, "package.json")).json();
  await Promise.all([
    step(() => quiet("the Bun starter's types", [bun, TSC, "-p", "."], bunApp)),
    step(() => quiet("the Bun starter's build", ["sh", "-c", scripts.build], bunApp)),
    step(() => quiet("the Vite starter's types", [bun, TSC, "-b"], viteApp)),
    step(() => quiet("the Vite starter's build", [bun, VITE, "build"], viteApp)),
  ]);
  for (const [what, command, cwd, env] of [
    ["the Bun starter in development", [bun, "--hot", "src/index.ts"], bunApp, {}],
    ["the Bun starter in production", [bun, "src/index.ts"], bunApp, { NODE_ENV: "production" }],
    ["the Vite starter in production", [bun, VITE, "preview", "--host", "127.0.0.1"], viteApp, {}],
  ] as const) {
    await step(async () => {
      const server = await serve([...command], cwd, env);
      try {
        await opens(browser, server.url, what);
      } finally {
        server.stop();
      }
    });
  }
} finally {
  await browser.close();
  await rm(work, { recursive: true, force: true });
}
if (failures.length > 0) {
  console.error(failures.join("\n\n"));
  process.exit(1);
}
