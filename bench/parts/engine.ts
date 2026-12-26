import { getQuickJS, type QuickJSContext } from "quickjs-emscripten";
import { build } from "../lib/build";
import { sizes } from "../lib/compress";
import { about, exact, type Part, type Sample } from "../lib/types";

/** React's server renderer asks for these two while it loads. The library must not. */
const SHIM = `globalThis.TextEncoder = class { encode(text) { return text; } };
globalThis.MessageChannel = class { constructor() { this.port1 = {}; this.port2 = { postMessage() {} }; } };
`;
const DRAWS = 5;
const ROWS = [70, 500] as const;

export const engine: Part = {
  name: "engine",
  rounds: 7,
  async open(stage) {
    if (!stage.has("server")) return { sample: async () => ({}), close: async () => {} };
    const [quickjs, { js }] = await Promise.all([getQuickJS(), build(stage, "server")]);
    if (js.length !== 1 || !js[0]) throw new Error("The server page must be one script");
    const { code } = js[0];
    // The bundle is a module only by its ending. An engine without modules runs it as a script.
    const script = `${SHIM}(() => {${code.replace(/export\s*\{\s*\};?\s*$/, "")}\n})();`;
    const { min, brotli } = sizes(code);
    return {
      async sample() {
        const runtime = quickjs.newRuntime();
        const context = runtime.newContext();
        // QuickJS calls this once for about every 10,000 calls and loop turns. It never stops a run.
        let checks = 0;
        runtime.setInterruptHandler(() => {
          checks += 1;
          return false;
        });
        const run = (source: string) => {
          const [from, before] = [performance.now(), checks];
          const handle = context.unwrapResult(context.evalCode(source));
          return { handle, time: performance.now() - from, checks: checks - before };
        };
        try {
          const loaded = run(script);
          loaded.handle.dispose();
          const metrics: Sample = {
            "bundle.min": exact(min, "B"),
            "bundle.brotli": exact(brotli, "B"),
            load: about(loaded.time, "ms", "QuickJS compiling and running the bundle"),
            "load.work": exact(loaded.checks),
            "load.memory": exact(usedBy(context), "B"),
          };
          for (const rows of ROWS) {
            const draws = Array.from({ length: rows === 70 ? DRAWS : 1 }, () => {
              const { handle, ...rest } = run(`draw(${rows})`);
              const html = context.getString(handle);
              handle.dispose();
              const links = html.split("/items/item").length + html.split('href="/items/').length;
              if (links < rows) throw new Error(`QuickJS drew ${links} rows, not ${rows}`);
              return { ...rest, html };
            });
            const times = draws.map(({ time }) => time).sort((a, b) => a - b);
            const page = sizes(draws[0]?.html ?? "");
            metrics[`draw-${rows}`] = about(
              times[times.length >> 1] ?? 0,
              "ms",
              "QuickJS running React's server renderer",
            );
            metrics[`draw-${rows}.work`] = exact(draws[0]?.checks ?? 0);
            metrics[`draw-${rows}.html.min`] = exact(page.min, "B");
            metrics[`draw-${rows}.html.brotli`] = exact(page.brotli, "B");
          }
          return metrics;
        } finally {
          context.dispose();
          runtime.dispose();
        }
      },
      close: async () => {},
    };
  },
};

function usedBy(context: QuickJSContext): number {
  const handle = context.runtime.computeMemoryUsage();
  const usage = context.dump(handle) as { memory_used_size: number };
  handle.dispose();
  return usage.memory_used_size;
}
