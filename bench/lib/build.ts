import { basename, join } from "node:path";
import { build as viteBuild } from "vite";
import type { Stage } from "./stage";

export type Bundler = "bun" | "vite";

export interface OutputFile {
  name: string;
  code: string;
  /** Null for a stylesheet. */
  map: { sources: (string | null)[]; mappings: string } | null;
  /** Loaded with the page, and not only once something asks for it. */
  first: boolean;
}

export interface Bundle {
  /** The script the page starts with. */
  entry: string;
  js: OutputFile[];
  css: OutputFile[];
}

const PRODUCTION = { "process.env.NODE_ENV": '"production"' };

/** Follows static imports from the entry. What only `import()` reaches loads later. */
function firstLoad(entry: string, imports: Map<string, readonly string[]>): Set<string> {
  const seen = new Set<string>();
  const queue = [entry];
  for (let name = queue.pop(); name !== undefined; name = queue.pop()) {
    if (seen.has(name)) continue;
    seen.add(name);
    queue.push(...(imports.get(name) ?? []));
  }
  return seen;
}

async function withBun(stage: Stage, app: string, minify: boolean): Promise<Bundle> {
  const result = await Bun.build({
    entrypoints: [join(stage.work, "apps", `${app}.tsx`)],
    target: "browser",
    splitting: true,
    minify,
    sourcemap: "external",
    define: PRODUCTION,
    jsx: { runtime: "automatic", development: false },
    metafile: true,
  });
  if (!result.success) throw new AggregateError(result.logs, `${app} did not build with Bun`);
  const maps = new Map<string, OutputFile["map"]>();
  for (const output of result.outputs) {
    if (output.kind === "sourcemap") {
      maps.set(basename(output.path, ".map"), JSON.parse(await output.text()));
    }
  }
  const imports = new Map<string, readonly string[]>();
  for (const [path, output] of Object.entries(result.metafile?.outputs ?? {})) {
    const now = output.imports.filter(({ kind }) => kind === "import-statement");
    imports.set(
      basename(path),
      now.map((item) => basename(item.path)),
    );
  }
  const scripts = result.outputs.filter(({ kind }) => kind === "entry-point" || kind === "chunk");
  const entry = basename(scripts.find(({ kind }) => kind === "entry-point")?.path ?? "");
  const first = firstLoad(entry, imports);
  const js = await Promise.all(
    scripts.map(async (output): Promise<OutputFile> => {
      const name = basename(output.path);
      const code = (await output.text()).replace(/\n\/\/# (?:debugId|sourceMappingURL)=.*$/gm, "");
      return { name, code, map: maps.get(name) ?? null, first: first.has(name) };
    }),
  );
  return { entry, js, css: [{ name: `${app}.css`, ...(await bunCss(stage, app, minify)) }] };
}

/** An app's stylesheet: its own when `--entries` gave one, else the one every app imports. */
async function cssEntry(stage: Stage, app: string): Promise<string> {
  const own = join(stage.work, "apps", `${app}.css`);
  return (await Bun.file(own).exists()) ? own : join(stage.work, "apps/app.css");
}

async function bunCss(stage: Stage, app: string, minify: boolean) {
  const result = await Bun.build({
    entrypoints: [await cssEntry(stage, app)],
    target: "browser",
    minify,
    external: ["/fonts/*"],
  });
  const code = (await result.outputs[0]?.text()) ?? "";
  return { code, map: null, first: true };
}

async function withVite(stage: Stage, app: string): Promise<Bundle> {
  const result = await viteBuild({
    root: stage.work,
    configFile: false,
    envFile: false,
    logLevel: "error",
    define: PRODUCTION,
    build: {
      write: false,
      sourcemap: "hidden",
      modulePreload: { polyfill: false },
      rolldownOptions: {
        input: { [app]: join(stage.work, "apps", `${app}.tsx`), style: await cssEntry(stage, app) },
      },
    },
  });
  const outputs = (Array.isArray(result) ? result : [result]).flatMap((one) =>
    "output" in one ? one.output : [],
  );
  const chunks = outputs.filter((one) => one.type === "chunk" && one.name !== "style");
  const entry = chunks.find((one) => one.type === "chunk" && one.isEntry)?.fileName ?? "";
  const imports = new Map(
    chunks.map((one) => [one.fileName, one.type === "chunk" ? one.imports : []] as const),
  );
  const first = firstLoad(entry, imports);
  const js: OutputFile[] = [];
  const css: OutputFile[] = [];
  for (const one of outputs) {
    const name = basename(one.fileName);
    if (one.type === "chunk") {
      if (one.name === "style") continue;
      js.push({ name, code: one.code, map: one.map, first: first.has(one.fileName) });
    } else if (name.endsWith(".css")) {
      css.push({ name, code: String(one.source), map: null, first: true });
    }
  }
  return { entry: basename(entry), js, css };
}

/** Builds one of the harness's apps for production. `minify: false` keeps names, for profiles. */
export function build(
  stage: Stage,
  app: string,
  bundler: Bundler = "bun",
  minify = true,
): Promise<Bundle> {
  return bundler === "bun" ? withBun(stage, app, minify) : withVite(stage, app);
}
