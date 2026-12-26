import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { type Bundler, build } from "../lib/build";
import { add, FORMATS, sizes } from "../lib/compress";
import { identify, type Owner, textByModule } from "../lib/sourcemap";
import type { Stage } from "../lib/stage";
import { exact, type Part, type Sample } from "../lib/types";

export const APPS = ["react", "button", "frame", "overview", "form", "everything"] as const;
const BUNDLERS: readonly Bundler[] = ["bun", "vite"];
const OWNERS: readonly Owner[] = ["pergola", "base-ui", "react"];

/** Straight to the button's file, so the difference is what the package's front door drags in. */
const DIRECT = `import { Button } from "../node_modules/pergola/src/controls/Button";
import { PergolaProvider } from "../node_modules/pergola/src/provider/PergolaProvider";
import { createRoot } from "react-dom/client";
const root = document.getElementById("root");
if (root) createRoot(root).render(<PergolaProvider><Button>Save</Button></PergolaProvider>);
`;

const measure = async (stage: Stage, app: string, bundler: Bundler) => {
  const bundle = await build(stage, app, bundler);
  const modules = new Map<string, { owner: Owner; text: string }>();
  for (const file of bundle.js.filter(({ first }) => first)) {
    if (!file.map) continue;
    for (const [path, text] of textByModule(file.code, file.map)) {
      const { module, owner } = identify(path);
      modules.set(module, { owner, text: (modules.get(module)?.text ?? "") + text });
    }
  }
  const textOf = (owner: Owner) =>
    [...modules.values()]
      .filter((one) => one.owner === owner)
      .map(({ text }) => text)
      .join("");
  return {
    first: add(bundle.js.filter(({ first }) => first).map(({ code }) => sizes(code))),
    later: add(bundle.js.filter(({ first }) => !first).map(({ code }) => sizes(code))),
    css: add(bundle.css.map(({ code }) => sizes(code))),
    owners: OWNERS.map((owner) => [owner, sizes(textOf(owner))] as const),
    modules: [...modules]
      .map(([module, { owner, text }]) => ({ module, owner, min: Buffer.byteLength(text) }))
      .sort((a, b) => b.min - a.min || (a.module < b.module ? -1 : 1)),
  };
};

type Measured = Awaited<ReturnType<typeof measure>>;

/** What each stylesheet weighs by itself, minified. */
async function stylesheets(stage: Stage) {
  const root = join(stage.work, "node_modules/pergola");
  const parts = await Array.fromAsync(new Bun.Glob("src/**/*.css").scan(root));
  const list = await Promise.all(
    ["base.css", "theme.css", ...parts]
      .filter((file) => !file.endsWith("index.css"))
      .map(async (file) => {
        const built = await Bun.build({ entrypoints: [join(root, file)], minify: true });
        const { min, brotli } = sizes((await built.outputs[0]?.text()) ?? "");
        return { file, min, brotli };
      }),
  );
  return list.sort((a, b) => b.min - a.min);
}

export const bytes: Part = {
  name: "bytes",
  rounds: 2,
  async open(stage) {
    await Bun.write(join(stage.work, "apps/direct.tsx"), DIRECT);
    const apps = APPS.filter((app) => stage.has(app));
    let last = new Map<string, Measured>();

    const sample = async (): Promise<Sample> => {
      const jobs = [...apps, "direct"].flatMap((app) => BUNDLERS.map((one) => [app, one] as const));
      const results = await Promise.all(
        jobs.map(async ([app, one]) => [`${app}.${one}`, await measure(stage, app, one)] as const),
      );
      last = new Map(results);
      const metrics: Sample = {};
      for (const [name, result] of last) {
        if (name.startsWith("direct")) continue;
        for (const format of FORMATS) {
          metrics[`${name}.js.${format}`] = exact(result.first[format], "B");
          metrics[`${name}.css.${format}`] = exact(result.css[format], "B");
        }
        metrics[`${name}.later.min`] = exact(result.later.min, "B");
        metrics[`${name}.later.brotli`] = exact(result.later.brotli, "B");
        for (const [owner, size] of result.owners) {
          metrics[`${name}.${owner}.min`] = exact(size.min, "B");
          // Compressed without its neighbours, so the owners add up to a little more than the whole.
          metrics[`${name}.${owner}.brotli`] = exact(size.brotli, "B");
        }
      }
      for (const bundler of BUNDLERS) {
        const [whole, direct] = [last.get(`button.${bundler}`), last.get(`direct.${bundler}`)];
        if (whole && direct) {
          metrics[`button.${bundler}.front-door.min`] = exact(
            whole.first.min - direct.first.min,
            "B",
          );
        }
      }
      const fonts = join(stage.work, "fonts");
      for (const font of await readdir(fonts)) {
        metrics[`fonts.${font}`] = exact(Bun.file(join(fonts, font)).size, "B");
      }
      return metrics;
    };

    return {
      sample,
      async details() {
        const direct = new Set(last.get("direct.bun")?.modules.map(({ module }) => module));
        const largest = [...last]
          .filter(([name]) => !name.startsWith("direct"))
          .map(([name, { modules }]) => {
            const of = (owner: Owner) =>
              modules.filter((one) => one.owner === owner).slice(0, name.startsWith("e") ? 25 : 15);
            return [name, { pergola: of("pergola"), "base-ui": of("base-ui") }] as const;
          });
        return {
          largest: Object.fromEntries(largest),
          keptOnlyByFrontDoor: last
            .get("button.bun")
            ?.modules.filter(({ module, owner }) => owner !== "app" && !direct.has(module)),
          button: last.get("button.bun")?.modules.filter(({ owner }) => owner === "pergola"),
          stylesheets: await stylesheets(stage),
        };
      },
      close: async () => {},
    };
  },
};
