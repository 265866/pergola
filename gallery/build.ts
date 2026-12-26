import { cp, mkdir, readdir, rm } from "node:fs/promises";
import { join } from "node:path";

const HERE = import.meta.dir;
const FONTS = join(HERE, "../node_modules/@fontsource-variable");

/** Collects `gallery/parts/*.tsx`, so adding a page never edits a shared list. */
const pagesPlugin: Bun.BunPlugin = {
  name: "gallery-pages",
  setup(build) {
    build.onResolve({ filter: /^gallery:pages$/ }, () => ({
      path: "pages",
      namespace: "gallery",
    }));
    build.onLoad({ filter: /.*/, namespace: "gallery" }, async () => {
      const files = (await readdir(join(HERE, "parts"))).filter((file) => file.endsWith(".tsx"));
      files.sort();
      const imports = files.map(
        (file, index) => `import page${index} from ${JSON.stringify(join(HERE, "parts", file))};`,
      );
      const list = files.map((_, index) => `page${index}`).join(", ");
      return {
        contents: `${imports.join("\n")}\nexport const pages = [${list}];`,
        loader: "js",
        resolveDir: HERE,
      };
    });
  },
};

const html = (script: string, title: string) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>${title}</title>
    <script src="/theme-init.js" data-key="gallery.theme"></script>
    <link rel="stylesheet" href="/gallery.css" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/${script}.js"></script>
  </body>
</html>
`;

/** Builds the gallery into a folder of plain files. Development React, so its warnings show. */
export async function buildGallery(outdir: string): Promise<void> {
  await rm(outdir, { recursive: true, force: true });
  await mkdir(outdir, { recursive: true });
  const result = await Bun.build({
    entrypoints: [join(HERE, "main.tsx"), join(HERE, "frame.tsx"), join(HERE, "gallery.css")],
    outdir,
    target: "browser",
    splitting: true,
    external: ["/fonts/*"],
    define: { "process.env.NODE_ENV": '"development"' },
    plugins: [pagesPlugin],
  });
  if (!result.success) throw new AggregateError(result.logs, "The gallery did not build");
  await Promise.all([
    Bun.write(join(outdir, "index.html"), html("main", "Pergola")),
    Bun.write(join(outdir, "frame.html"), html("frame", "Pergola part")),
    cp(join(FONTS, "inter/files/inter-latin-wght-normal.woff2"), join(outdir, "fonts/inter.woff2")),
    cp(
      join(FONTS, "jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2"),
      join(outdir, "fonts/mono.woff2"),
    ),
    cp(join(HERE, "../theme-init.js"), join(outdir, "theme-init.js")),
    cp(join(HERE, "themes"), join(outdir, "themes"), { recursive: true }),
  ]);
}

/** The strictest policy an app uses, so every part is always tried under it. */
export const POLICY =
  "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; frame-src 'self'; base-uri 'none'; form-action 'self'";

/** Serves a built gallery on loopback. Port 0 picks a free one. */
export function serveGallery(folder: string, port = 0): Bun.Server<undefined> {
  return Bun.serve({
    hostname: "127.0.0.1",
    port,
    async fetch(request) {
      const { pathname } = new URL(request.url);
      const name = pathname === "/" ? "index.html" : pathname.slice(1);
      const headers = { "content-security-policy": POLICY, "cache-control": "no-store" };
      if (name.includes("..")) return new Response("Not found", { status: 404, headers });
      const file = Bun.file(join(folder, name));
      if (!(await file.exists())) return new Response("Not found", { status: 404, headers });
      return new Response(file, { headers });
    },
  });
}
