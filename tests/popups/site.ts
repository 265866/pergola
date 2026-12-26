import { copyFile, cp, mkdir, mkdtemp, readdir, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

async function run(cwd: string, ...args: string[]) {
  const child = Bun.spawn([process.execPath, ...args], { cwd, stderr: "pipe", stdout: "pipe" });
  const [code, out, err] = await Promise.all([
    child.exited,
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ]);
  if (code) throw new Error(err);
  return out.trim();
}

async function reader(folder: string) {
  if (process.env.POPUP_READER) return Bun.file(process.env.POPUP_READER).text();
  await mkdir(folder);
  await Bun.write(join(folder, "package.json"), JSON.stringify({ private: true }));
  await run(folder, "add", "--ignore-scripts", "--exact", "@guidepup/virtual-screen-reader@0.33.0");
  return Bun.file(
    join(folder, "node_modules/@guidepup/virtual-screen-reader/lib/esm/index.browser.js"),
  ).text();
}

// Build a disposable app so both React entry points and the library resolve one React.
export async function site(checkout: string, speech: boolean, ssr: boolean) {
  const root = await mkdtemp(join(tmpdir(), "popup-tests-"));
  try {
    const example = join(root, "tests/popups");
    await mkdir(example, { recursive: true });
    await cp(join(checkout, "src"), join(root, "src"), { recursive: true });
    for (const file of await readdir(checkout))
      if (/\.(?:tsx?|css)$/.test(file)) await copyFile(join(checkout, file), join(root, file));
    for (const file of ["fixture.tsx", "client.tsx", "server.tsx"])
      await copyFile(join(import.meta.dir, file), join(example, file));
    const installed = await Bun.file(join(checkout, "node_modules/react/package.json")).exists();
    await symlink(
      join(installed ? checkout : join(import.meta.dir, "../.."), "node_modules"),
      join(root, "node_modules"),
      "dir",
    );
    const [bundle, css, voice, html] = await Promise.all([
      Bun.build({
        entrypoints: [join(example, "client.tsx")],
        target: "browser",
        define: { "process.env.NODE_ENV": '"development"' },
      }),
      Bun.build({ entrypoints: [join(root, "styles.css")] }),
      speech ? reader(join(root, "speech")) : "",
      ssr ? run(root, "tests/popups/server.tsx").catch((e) => `ERROR ${String(e)}`) : "",
    ]);
    const js = bundle.outputs[0],
      styles = css.outputs[0];
    if (!js || !styles) throw new Error([...bundle.logs, ...css.logs].join("\n"));
    const sheet = `${await styles.text()}\n${await Bun.file(join(import.meta.dir, "fixture.css")).text()}`;
    return Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      fetch(request) {
        const { pathname, searchParams } = new URL(request.url);
        switch (pathname) {
          case "/client.js":
            return new Response(js);
          case "/reader.js":
            return new Response(voice, { headers: { "Content-Type": "text/javascript" } });
          case "/app.css":
            return new Response(sheet, { headers: { "Content-Type": "text/css" } });
          case "/":
            return new Response(
              `<!doctype html><html lang="en" dir="${searchParams.has("rtl") ? "rtl" : "ltr"}">
          <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
          <title>Fruit</title><link rel="stylesheet" href="/app.css">
          <body><div id="app">${searchParams.has("start") ? html : ""}</div><script type="module" src="/client.js"></script></body></html>`,
              {
                headers: {
                  "Content-Type": "text/html; charset=utf-8",
                  "Content-Security-Policy":
                    "default-src 'self'; style-src 'self'; object-src 'none'; base-uri 'none'",
                },
              },
            );
          default:
            return new Response(null, { status: 404 });
        }
      },
    });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}
