import { cp, mkdir, mkdtemp, readdir, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";

const APPS = join(import.meta.dir, "../apps");
const SKIPPED = new Set(["node_modules", ".git", "dist", ".artifacts", "bench"]);

/** One checkout, installed beside the harness's own apps as an app would have it. */
export interface Stage {
  label: string;
  commit: string;
  /** The folder the apps are built in. It holds `apps/` and `node_modules/`. */
  work: string;
  /** Parts whose source still says they are not built. */
  notBuilt: string[];
  /** Entry files that `--entries` replaced. */
  replaced: string[];
  /** Whether an app can be measured, so a stub is never taken for a fast part. */
  has(app: string): boolean;
  close(): Promise<void>;
}

const NEEDS: Record<string, readonly string[]> = {
  overview: ["DataTable"],
  live: ["DataTable"],
  server: ["DataTable"],
  form: ["Dialog", "FormField", "Menu", "Select", "Switch", "TextField", "Toast"],
  workbench: [
    "DataTable",
    "Dialog",
    "FilterBar",
    "FormField",
    "Menu",
    "SearchField",
    "Select",
    "Switch",
    "TextField",
  ],
};

async function commitOf(root: string): Promise<string> {
  const git = async (...args: string[]) => {
    const child = Bun.spawn(["git", "-C", root, ...args], { stdout: "pipe", stderr: "ignore" });
    return (await new Response(child.stdout).text()).trim();
  };
  const commit = await git("rev-parse", "--short", "HEAD");
  if (!commit) return "not a git checkout";
  const changed = await git("status", "--porcelain", "--", ".", ":!bench");
  return changed ? `${commit} with changes` : commit;
}

/** Folders and files the package leaves out, from `.gitattributes`. */
async function leftOut(root: string): Promise<Set<string>> {
  const file = Bun.file(join(root, ".gitattributes"));
  const text = (await file.exists()) ? await file.text() : "";
  const names = [...text.matchAll(/^\/(\S+)\s+export-ignore/gm)].map(([, name = ""]) => name);
  return new Set([...SKIPPED, ...names]);
}

/**
 * Copies the package's own files to `node_modules/pergola` in a new folder and links the checkout's
 * dependencies beside it. The checkout is only read.
 */
export async function openStage(checkout: string, entries?: string): Promise<Stage> {
  const root = resolve(checkout);
  const modules = join(root, "node_modules");
  const installed = await readdir(modules).catch(() => null);
  if (!installed?.includes("react")) {
    throw new Error(
      `${root} has no dependencies. Run "bun install --frozen-lockfile" there first.`,
    );
  }
  const work = await mkdtemp(join(tmpdir(), "pergola-bench-"));
  const library = join(work, "node_modules/pergola");
  await mkdir(library, { recursive: true });
  const skipped = await leftOut(root);
  const files = (await readdir(root)).filter((name) => !skipped.has(name));
  await Promise.all([
    ...files.map((name) => cp(join(root, name), join(library, name), { recursive: true })),
    ...installed
      .filter((name) => !name.startsWith(".") && name !== "pergola")
      .map((name) => symlink(join(modules, name), join(work, "node_modules", name))),
    cp(APPS, join(work, "apps"), { recursive: true }),
  ]);
  // The two fonts the gallery serves. The library ships none, so an app downloads them itself.
  const fonts = join(modules, "@fontsource-variable");
  const latin = (font: string) => join(fonts, font, `files/${font}-latin-wght-normal.woff2`);
  await Promise.all([
    cp(latin("inter"), join(work, "fonts/inter.woff2")),
    cp(latin("jetbrains-mono"), join(work, "fonts/mono.woff2")),
  ]);
  const replaced = entries ? await readdir(entries) : [];
  if (entries) await cp(entries, join(work, "apps"), { recursive: true, force: true });

  const notBuilt: string[] = [];
  for await (const file of new Bun.Glob("src/*/*.tsx").scan(library)) {
    if (file.endsWith("/stub.tsx")) continue;
    const text = await Bun.file(join(library, file)).text();
    if (/\b(?:stub|notBuilt)\(/.test(text)) notBuilt.push(basename(file, ".tsx"));
  }
  return {
    label: basename(root),
    commit: await commitOf(root),
    work,
    notBuilt: notBuilt.sort(),
    replaced,
    has: (app) => !(NEEDS[app] ?? []).some((name) => notBuilt.includes(name)),
    close: () => rm(work, { recursive: true, force: true }),
  };
}
