import { cp, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

/**
 * Installs the package the way an app gets it from a GitHub tag, builds an app with `bun build` and
 * with Vite, and does the same with the folder copied in and reached through a path alias.
 */
const ROOT = join(import.meta.dir, "..");
const work = await mkdtemp(join(tmpdir(), "pergola-package-"));

async function run(command: string[], cwd: string, env: Record<string, string> = {}) {
  const child = Bun.spawn(command, {
    cwd,
    env: { ...process.env, ...env },
    stdout: "pipe",
    stderr: "pipe",
  });
  const [out, error] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ]);
  if ((await child.exited) !== 0) {
    throw new Error(`${command.join(" ")} failed in ${cwd}\n${out}\n${error}`);
  }
  return out.trim();
}

/** Makes the archive GitHub would, from the files as they are now, committed or not. */
async function pack(): Promise<string> {
  const env = { GIT_INDEX_FILE: join(work, "index") };
  await run(["git", "add", "--all"], ROOT, env);
  const tree = await run(["git", "write-tree"], ROOT, env);
  const file = join(work, "pergola.tgz");
  await run(["git", "archive", "--format=tgz", "--prefix=pergola/", "-o", file, tree], ROOT);
  return file;
}

/** Without it, Bun writes each font into the stylesheet. */
const FONTS = ["--external", "*.woff2"];

const APP = `import { createRoot } from "react-dom/client";
import { AppShell, Button, PergolaProvider } from "pergola";
import "./app.css";
const root = document.getElementById("root");
if (root) createRoot(root).render(
  <PergolaProvider><AppShell brand="Lookout" currentPath="/"><Button>Save</Button></AppShell></PergolaProvider>,
);
`;
const CSS = `@import "pergola/layers.css";
@import "pergola/styles.css";
@import "pergola/shadcn.css";
@import "pergola/fonts.css";
:root { --pg-accent: light-dark(#1f5fbf, #7db1ff); --pg-on-accent: light-dark(#fff, #000); }
`;
const HTML = `<!doctype html><div id="root"></div><script type="module" src="./app.tsx"></script>`;

async function writeApp(folder: string, packageJson: object): Promise<void> {
  await mkdir(folder, { recursive: true });
  await Promise.all([
    Bun.write(join(folder, "app.tsx"), APP),
    Bun.write(join(folder, "app.css"), CSS),
    Bun.write(join(folder, "index.html"), HTML),
    Bun.write(join(folder, "package.json"), JSON.stringify(packageJson, null, 2)),
  ]);
}

async function checkOutput(folder: string, output: string): Promise<void> {
  let css = "";
  let script = "";
  for await (const file of new Bun.Glob("**/*.{css,js}").scan(join(folder, output))) {
    const text = await Bun.file(join(folder, output, file)).text();
    if (file.endsWith(".css")) css += text;
    else script += text;
  }
  // Bundlers write the order in different ways. What counts is where each layer is first named.
  const order: string[] = [];
  for (const [, names = ""] of css.matchAll(/@layer\s+([^{;]+)/g)) {
    for (const name of names.split(",")) {
      if (!order.includes(name.trim())) order.push(name.trim());
    }
  }
  if (order.join() !== "theme,base,components,pergola,utilities") {
    throw new Error(`${folder}/${output}: the layers are in the order ${order.join()}`);
  }
  // A strict policy blocks a font inside the stylesheet, and the page would download it as text.
  const fonts = [...css.matchAll(/url\(["']?([^)"']+)/g)].map(([, address = ""]) => address);
  if (fonts.length !== 4 || fonts.some((address) => !/^[./][\w./-]+\.woff2$/.test(address))) {
    throw new Error(`${folder}/${output}: fonts at ${fonts.join().slice(0, 200)}`);
  }
  if (!css.includes(".pg-button")) throw new Error(`${folder}/${output}: no styles`);
  if (!script.includes("pg-button")) throw new Error(`${folder}/${output}: no parts`);
}

const versions = (await Bun.file(join(ROOT, "package.json")).json()).devDependencies;
const react = { react: versions.react, "react-dom": versions["react-dom"] };

try {
  const archive = await pack();
  const names = (await run(["tar", "-tzf", archive], work)).split("\n");
  const extra = names.filter((name) =>
    /^pergola\/(?:tests|gallery|tools|contract|\.github)\//.test(name),
  );
  if (extra.length > 0) throw new Error(`the archive holds ${extra.length} files no app needs`);

  const vite = join(ROOT, "node_modules/vite/bin/vite.js");
  const bun = process.execPath;

  const installed = join(work, "installed");
  await writeApp(installed, { dependencies: { pergola: `file:${archive}`, ...react } });
  await run([bun, "install"], installed);
  await Promise.all([
    run([bun, "build", "./app.tsx", "--outdir", "bun", "--minify", ...FONTS], installed),
    run([bun, vite, "build", "--outDir", "vite", "--logLevel", "error"], installed),
  ]);
  await Promise.all([checkOutput(installed, "bun"), checkOutput(installed, "vite")]);
  const cssTool = join(installed, "node_modules/.bin/pergola-css");
  await run([cssTool, "app.tsx", "--out", "pergola.css"], installed);
  await run([cssTool, "app.tsx", "--out", "pergola.css", "--check"], installed);
  const trimmed = await Bun.file(join(installed, "pergola.css")).text();
  if (!trimmed.includes(".pg-sidebar") || trimmed.includes(".pg-table")) {
    throw new Error("pergola-css kept the wrong styles");
  }
  console.log("ok   pergola-css");
  const theme = await run(
    [join(installed, "node_modules/.bin/pergola-theme-check"), "app.css"],
    installed,
  );
  console.log(`ok   installed from an archive of ${names.length} files, with bun build and Vite`);
  console.log(`ok   pergola-theme-check: ${theme}`);

  const copied = join(work, "copied");
  await writeApp(copied, {
    dependencies: react,
  });
  await run(["tar", "-xzf", archive], work);
  await cp(join(work, "pergola"), join(copied, "vendor/pergola"), { recursive: true });
  await Promise.all([
    Bun.write(
      join(copied, "tsconfig.json"),
      JSON.stringify({
        compilerOptions: {
          jsx: "react-jsx",
          paths: { pergola: ["./vendor/pergola"], "pergola/*": ["./vendor/pergola/*"] },
        },
      }),
    ),
    Bun.write(
      join(copied, "vite.config.js"),
      `export default { resolve: { alias: { pergola: new URL("./vendor/pergola", import.meta.url).pathname } } };`,
    ),
    run([bun, "install"], copied),
  ]);
  await Promise.all([
    run([bun, "build", "./app.tsx", "--outdir", "bun", ...FONTS], copied),
    run([bun, vite, "build", "--outDir", "vite", "--logLevel", "error"], copied),
  ]);
  await Promise.all([checkOutput(copied, "bun"), checkOutput(copied, "vite")]);
  console.log("ok   copied as a folder behind a path alias, with bun build and Vite");
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await rm(work, { recursive: true, force: true });
}
