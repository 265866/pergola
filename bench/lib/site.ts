import { join } from "node:path";
import { makeOverview } from "../apps/shared/data";
import { type Bundle, type Bundler, build } from "./build";
import { brotli } from "./compress";
import type { Stage } from "./stage";

const POLICY =
  "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'";
const TYPES: Record<string, string> = {
  css: "text/css; charset=utf-8",
  html: "text/html; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  json: "application/json",
  woff2: "font/woff2",
};

export interface Site {
  /** Ends with a slash. */
  url: string;
  bundles: ReadonlyMap<string, Bundle>;
  close(): Promise<void>;
}

interface File {
  plain: Uint8Array<ArrayBuffer>;
  packed: Uint8Array<ArrayBuffer> | null;
  headers: Record<string, string>;
}

/** Always as long, so a tag never changes how many bytes an answer has. */
const hash = (data: string | Uint8Array) => Bun.hash(data).toString(36).padStart(13, "0");

/** What the library's `drawPage` says on `<html>` for a phone's bar. */
const BAR = ' data-pg-bar="768"';

const page = (name: string, scripts: string[], styles: string[], drawn: string) => `<!doctype html>
<html lang="en"${drawn.includes('data-phone-nav="bar"') ? BAR : ""}>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>${name}</title>
    <script src="/assets/theme-init.js" data-key="bench.theme" data-default="dark"></script>
${styles.map((href) => `    <link rel="stylesheet" href="${href}" />`).join("\n")}
${scripts
  .map((src, index) =>
    index === 0
      ? `    <script type="module" crossorigin src="${src}"></script>`
      : `    <link rel="modulepreload" crossorigin href="${src}" />`,
  )
  .join("\n")}
  </head>
  <body>
    <div id="root">${drawn}</div>
  </body>
</html>
`;

/**
 * Serves built apps on loopback the way a well set up server would: brotli made ahead at the strongest
 * level, assets cached for good, and pages checked again by their tag.
 */
export async function openSite(
  stage: Stage,
  apps: readonly string[],
  {
    bundler = "bun",
    minify = true,
    drawn = {},
  }: {
    bundler?: Bundler;
    minify?: boolean;
    /** Markup that an app's page already has, by the app's name. */
    drawn?: Readonly<Record<string, string>>;
  } = {},
): Promise<Site> {
  const files = new Map<string, File>();
  const bundles = new Map<string, Bundle>();
  const put = (path: string, data: string | Uint8Array, lasting: boolean, compress = true) => {
    const plain = new Uint8Array(typeof data === "string" ? new TextEncoder().encode(data) : data);
    const packed = compress ? new Uint8Array(brotli(plain)) : null;
    const headers = {
      "content-type": TYPES[path.split(".").pop() ?? ""] ?? "application/octet-stream",
      "content-security-policy": POLICY,
      // Lets the page read a clock that is precise to 5 microseconds.
      "cross-origin-opener-policy": "same-origin",
      "cross-origin-embedder-policy": "require-corp",
      "cache-control": lasting ? "public, max-age=31536000, immutable" : "no-cache",
      etag: `"${hash(plain)}"`,
      vary: "accept-encoding",
    };
    files.set(path, { plain, packed, headers });
  };

  const library = join(stage.work, "node_modules/pergola");
  put("/assets/theme-init.js", await Bun.file(join(library, "theme-init.js")).text(), true);
  for (const font of ["inter", "mono"]) {
    const data = await Bun.file(join(stage.work, "fonts", `${font}.woff2`)).bytes();
    put(`/fonts/${font}.woff2`, data, true, false);
  }
  const fonts = await Bun.file(join(stage.work, "apps/fonts.css")).text();
  await Promise.all(
    apps.map(async (app) => {
      const bundle = await build(stage, app, bundler, minify);
      bundles.set(app, bundle);
      const { entry, js, css } = bundle;
      // The bundler already named chunks by their content. Bun names an entry only by its file.
      const scripts = js.filter(({ first, name }) => first && name !== entry);
      for (const { name, code } of js) put(`/assets/${name}`, code, true);
      const style = `${fonts}${css.map(({ code }) => code).join("\n")}`;
      put(`/assets/${app}-${hash(style)}.css`, style, true);
      put(
        `/${app}.html`,
        page(
          app,
          [entry, ...scripts.map(({ name }) => name)].map((name) => `/assets/${name}`),
          [`/assets/${app}-${hash(style)}.css`],
          drawn[app] ?? "",
        ),
        false,
      );
    }),
  );
  put("/api/overview.json", JSON.stringify(makeOverview(70)), false);

  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      const { pathname } = new URL(request.url);
      const file = files.get(pathname === "/api/overview" ? "/api/overview.json" : pathname);
      if (!file) return new Response("Not found", { status: 404 });
      const { headers, packed, plain } = file;
      if (request.headers.get("if-none-match") === headers.etag) {
        return new Response(null, { status: 304, headers });
      }
      const accepts = request.headers.get("accept-encoding")?.includes("br");
      if (packed && accepts) {
        return new Response(packed, { headers: { ...headers, "content-encoding": "br" } });
      }
      return new Response(plain, { headers });
    },
  });
  return { url: server.url.href, bundles, close: () => server.stop(true) };
}
