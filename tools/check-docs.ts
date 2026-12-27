import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { zstdDecompressSync } from "node:zlib";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import pkg from "../package.json";
import { launch } from "../tests/browser/harness";
import { makeApp, pack, ROOT, run } from "./pack";

/**
 * Does what README.md and LOADING.md say, with their code exactly as it is printed. A block that nothing here
 * runs is an error, so a new one needs a step of its own. `tests/fixtures/guide` has what the text takes for
 * granted, such as the app's router. Nothing is downloaded.
 */
const FIXTURES = join(ROOT, "tests/fixtures");
const TSC = join(ROOT, "node_modules/typescript/bin/tsc");
const VITE = join(ROOT, "node_modules/vite/bin/vite.js");
const bun = process.execPath;

interface Block {
  where: string;
  language: string;
  text: string;
}
const blocks: Block[] = [];
for (const file of ["README.md", "LOADING.md"]) {
  const text = await Bun.file(join(ROOT, file)).text();
  for (const found of text.matchAll(/^( *)```(\w+)\n([\s\S]*?)^ *```$/gm)) {
    const [, indent = "", language = "", code = ""] = found;
    const line = text.slice(0, found.index).split("\n").length;
    const lines = code.split("\n").map((one) => one.replace(indent, ""));
    blocks.push({ where: `${file}:${line}`, language, text: lines.join("\n") });
  }
}
const readme = await Bun.file(join(ROOT, "README.md")).text();

/** The one block that has this in it. */
function take(language: string, part: string): string {
  const found = blocks.filter((one) => one.language === language && one.text.includes(part));
  const [block] = found;
  if (!block || found.length > 1)
    throw new Error(`${found.length} blocks of ${language} have ${part}`);
  blocks.splice(blocks.indexOf(block), 1);
  return block.text;
}

function equal(now: unknown, expected: unknown, what: string): void {
  if (!Bun.deepEquals(now, expected)) {
    throw new Error(`${what}: expected ${Bun.inspect(expected)}, got ${Bun.inspect(now)}`);
  }
}

/** Code from the middle of a function, as a function that gives back what it names. Imports go first. */
function inFunction(name: string, given: string, code: string, gives: string): string {
  const lines = code.split("\n");
  const isImport = (line: string) => line.startsWith("import ");
  return `${given}\n${lines.filter(isImport).join("\n")}\nexport ${name} {\n${lines
    .filter((line) => !isImport(line))
    .join("\n")}\n${gives}\n}\n`;
}

/** Code of an app's own file, whose `usePoll` is called in a part. */
function withHook(given: string, code: string, gives: string): string {
  const lines = code.trim().split("\n");
  const isHook = (line: string) => line.startsWith("const poll = ");
  const outside = lines.filter((line) => !isHook(line)).join("\n");
  const inside = lines.filter(isHook).join("\n");
  return `${given}\n${outside}\nexport function usePart() {\n${inside}\nreturn poll;\n}\nexport { ${gives} };\n`;
}

function Calls({ act }: { act: () => void }): null {
  act();
  return null;
}

/** What a hook gives in the first drawing of a part. */
function drawHook<Result>(use: () => Result): Result {
  const results: Result[] = [];
  renderToString(createElement(Calls, { act: () => void results.push(use()) }));
  const [result] = results;
  if (result === undefined) throw new Error("The part was not drawn");
  return result;
}

const work = await mkdtemp(join(tmpdir(), "pergola-docs-"));
const browser = await launch();
const answers = new Map<string, (request: Request) => Response | Promise<Response>>();
const asked: string[] = [];
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  fetch(request) {
    const { pathname } = new URL(request.url);
    asked.push(pathname);
    return answers.get(pathname)?.(request) ?? new Response(null, { status: 404 });
  },
});
const html = (text: string) => () =>
  new Response(text, { headers: { "content-type": "text/html" } });

try {
  const archive = await pack(work);
  const app = await makeApp(join(FIXTURES, "guide"), join(work, "app"));
  await run(["tar", "-xzf", archive, "-C", join(app, "node_modules")], work);
  const write = (file: string, text: string) => Bun.write(join(app, file), text);
  const load = (file: string) => import(join(app, file));
  /** Each line of a block for the terminal, in the folder of the app. */
  const inTerminal = async (text: string, cwd = app) => {
    for (const line of text.trim().split("\n")) {
      const [command = "", ...words] = line.split(/\s+/);
      await run([command === "bun" ? bun : command, ...words], cwd);
    }
  };

  // Install, and develop.
  equal(
    take("sh", "bun add").trim(),
    `bun add github:265866/pergola#v${pkg.version}`,
    "How to install it",
  );
  const scripts: Record<string, string> = pkg.scripts;
  for (const [, name = ""] of take("sh", "playwright-core install").matchAll(/^bun run (\S+)/gm)) {
    if (!scripts[name]) throw new Error(`There is no script named ${name}`);
  }

  // The first app, its styles and its theme.
  const names = "BellIcon, items, OverviewIcon, reload, RouterLink, updatedAt, usePath";
  await write(
    "src/App.tsx",
    `import { ${names} } from "./given";\n${take("tsx", "export function App")}\n${take("tsx", "function AppLink")}`,
  );
  await write(
    "src/app.css",
    take("css", '@import "pergola/layers.css";\n@import "pergola/styles.css"'),
  );
  await write("src/fonts.css", take("css", "fonts.css"));
  await write("src/theme.css", take("css", "--pg-on-accent"));
  await write("src/tailwind.css", take("css", "tailwindcss"));
  // Tailwind is not installed here. These are the layers it begins with, and a reset.
  await write(
    "node_modules/tailwindcss/index.css",
    "@layer theme, base, components, utilities;\n@layer base { button { padding: 0 } }\n",
  );
  await write(
    "node_modules/tailwindcss/package.json",
    JSON.stringify({ name: "tailwindcss", exports: { ".": { style: "./index.css" } } }),
  );
  const cssCommand = take("sh", "css-cli.ts").trim();
  await inTerminal(`${cssCommand}\n${cssCommand} --check`);
  await inTerminal(take("sh", "theme-check-cli.ts"));
  await Promise.all(
    ["app", "fonts", "tailwind", "pergola"].map(async (name) => {
      await run(
        [bun, "build", `src/${name}.css`, "--outdir", "built", "--external", "*.woff2"],
        app,
      );
      if (name === "fonts") return;
      const css = await Bun.file(join(app, `built/${name}.css`)).text();
      if (!css.includes(".pg-shell")) throw new Error(`${name}.css has no styles of the shell`);
      const order = [...css.matchAll(/@layer\s+([^{;]+)/g)].flatMap(([, all = ""]) =>
        all.split(","),
      );
      const first = [...new Set(order.map((one) => one.trim()))];
      if (first.indexOf("pergola") > first.indexOf("utilities")) {
        throw new Error(`${name}.css has the layers in the order ${first.join()}`);
      }
    }),
  );

  // Fetching less.
  const [inApp = "", onServer = ""] = take("ts", "answerPolls()").split("// On the server\n");
  await write(
    "src/client.tsx",
    withHook('import type { Overview } from "./given";', inApp, "read"),
  );
  await write(
    "src/server.ts",
    inFunction(
      "async function handle(request: Request)",
      'import { readOverview, user } from "./given";',
      onServer.replace("const answer = answerPolls();\n", ""),
      "",
    ).replace("export async", "const answer = answerPolls();\nexport async"),
  );
  await write(
    "src/shared.tsx",
    withHook(
      'import { read, user } from "./given";',
      take("ts", "shareTabs(cache, user.id)"),
      "stopSharing",
    ),
  );
  await write(
    "src/polls.tsx",
    `import { createRoot } from "react-dom/client";
import { read, usePart as useOverview } from "./client";
import { stopSharing, usePart as useShared } from "./shared";
function Polls() {
  const [one, two] = [useOverview(), useShared()];
  return <p>{one.data?.items.length} and {two.data?.items.length}</p>;
}
const root = document.getElementById("root");
if (root) createRoot(root).render(<Polls />);
Object.assign(window, { read, stopSharing });
`,
  );

  // Drawn on a server, and ahead.
  await write(
    "src/strict.tsx",
    inFunction(
      "function draw()",
      'import { App } from "./App";',
      take("tsx", "strictMarkup(renderToString"),
      "return { body, policy, hash };",
    ),
  );
  await write(
    "src/ahead.tsx",
    inFunction(
      "async function draw()",
      'import { App } from "./App";',
      take("tsx", "await drawPage({"),
      "return { html, hashes };",
    ),
  );
  await write(
    "src/files.ts",
    inFunction(
      "async function split(html: string)",
      "",
      take("ts", "Bun.hash(text)"),
      "return { page, files };",
    ),
  );
  await write(
    "src/saved.tsx",
    `import { usePoll } from "pergola";
import { useEffect, useState } from "react";
import { type Overview, read } from "./given";
${take("tsx", "function loadSaved()")}
export { loadSaved, save, useOverview };
`,
  );
  await write(
    "src/dictionary.ts",
    inFunction(
      "function compress(last: Buffer, next: Buffer)",
      'import { createHash } from "node:crypto";\nimport { constants, zstdCompressSync } from "node:zlib";',
      take("ts", "zstdCompressSync(next"),
      "return { file, start };",
    ),
  );
  await write(
    "src/main.tsx",
    `import { startTransition } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { App } from "./App";
import "./app.css";
${take("tsx", "startTransition(")}`,
  );
  await write(
    "index.html",
    '<!doctype html><div id="root"></div><script type="module" src="/src/main.tsx"></script>',
  );
  await write("vite.config.js", take("js", "codeSplitting"));
  await Promise.all([
    run([bun, TSC, "-p", "."], app),
    run([bun, VITE, "build", "--logLevel", "error"], app),
  ]);
  const built = [...new Bun.Glob("dist/assets/*.js").scanSync(app)].join();
  for (const name of ["react", "pergola"]) {
    if (!built.includes(`/${name}-`)) throw new Error(`Vite made no file for ${name}: ${built}`);
  }
  // Only what the page starts with is in them. The rest still comes when it is needed.
  if (!built.includes("/MenuPopup-")) throw new Error(`The menu is there from the start: ${built}`);

  const { App } = await load("src/App.tsx");
  if (!renderToString(createElement(App)).includes('data-router="top"')) {
    throw new Error("The app's link was not used");
  }
  const strict = (await load("src/strict.tsx")).draw();
  if (!strict.body.startsWith('<div id="root">')) throw new Error("strictMarkup drew nothing");
  equal(strict.policy, `script-src 'self' ${strict.hash}; style-src 'self'`, "Policy");
  await mkdir(join(app, "dist/assets"), { recursive: true });
  await Bun.write(join(app, "dist/assets/app.css"), Bun.file(join(app, "built/app.css")));
  const here = process.cwd();
  process.chdir(app);
  const ahead = await (await load("src/ahead.tsx")).draw();
  process.chdir(here);
  if (!ahead.html.includes("<style>") || !ahead.hashes.style) throw new Error("No styles inside");
  process.chdir(app);
  const apart = await (await load("src/files.ts")).split(ahead.html);
  process.chdir(here);
  const short = Object.keys(apart.files);
  if (short.length === 0 || apart.page.includes("<script>")) {
    throw new Error("A short script stayed in the page");
  }

  const stored = new Map<string, string>();
  Object.assign(globalThis, {
    localStorage: {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
    },
  });
  const saved = await load("src/saved.tsx");
  equal(saved.loadSaved(), undefined, "Nothing saved");
  const some = { items: [{ id: 1, name: "a" }] };
  saved.save(some, 5);
  equal(saved.loadSaved(), { data: some, at: 5 }, "Saved data");
  stored.set("overview", "{");
  equal(saved.loadSaved(), undefined, "Saved data that is cut off");
  drawHook(saved.useOverview);

  const last = Buffer.from(await Bun.file(join(app, "built/app.css")).text());
  const next = Buffer.concat([last, Buffer.from("/* new */")]);
  const { file, start } = (await load("src/dictionary.ts")).compress(last, next);
  const body = file.subarray(start.length + 32);
  equal(zstdDecompressSync(body, { dictionary: last }).equals(next), true, "The new file");
  if (body.length > next.length / 50) throw new Error(`The difference has ${body.length} bytes`);

  // What a browser makes of the polls.
  const { handle } = await load("src/server.ts");
  const statuses: number[] = [];
  answers.set("/api/overview", async (request) => {
    const answer: Response = await handle(request);
    statuses.push(answer.status);
    return answer;
  });
  await run([bun, "build", "src/polls.tsx", "--target", "browser", "--outdir", "built"], app);
  const script = await Bun.file(join(app, "built/polls.js")).text();
  answers.set(
    "/polls.js",
    () => new Response(script, { headers: { "content-type": "text/javascript" } }),
  );
  answers.set(
    "/polls",
    html('<!doctype html><div id="root"></div><script type="module" src="/polls.js"></script>'),
  );
  const page = await browser.newPage();
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  const visit = (path: string) => page.goto(new URL(path, server.url).href);
  await visit("/polls");
  await page.getByText("20 and 20").waitFor({ timeout: 5000 });
  const isSame = await page.evaluate(async () => {
    const { read, stopSharing } = window as unknown as {
      read: (context: { signal: AbortSignal; previous?: unknown }) => Promise<unknown>;
      stopSharing: () => void;
    };
    const { signal } = new AbortController();
    const first = await read({ signal });
    const second = await read({ signal, previous: first });
    stopSharing();
    return first === second;
  });
  equal(isSame, true, "The same data twice");
  equal(statuses.at(-1), 304, "The last answer");
  equal(problems, [], "Errors in the page");

  // What it makes of the markup.
  const packed = (path: string, type: string) => async () =>
    new Response(await Bun.file(join(app, "node_modules/pergola", path)).text(), {
      headers: { "content-type": type },
    });
  answers.set("/theme-init.js", packed("theme-init.js", "text/javascript"));
  answers.set("/static.css", packed("static.css", "text/css"));
  answers.set("/theme", html(`<!doctype html><head>${take("html", "theme-init.js")}</head>`));
  answers.set(
    "/static",
    html(`<!doctype html><link rel="stylesheet" href="/static.css">${take("html", "pg-button")}`),
  );
  answers.set(
    "/prose",
    html(
      `<!doctype html><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/static.css">${take("html", "pg-prose")}`,
    ),
  );
  answers.set(
    "/preload",
    html(
      `<!doctype html><head>${take("html", 'rel="preload"')}</head><script type="module">window.data = await (await fetch("/api/overview")).json()</script>`,
    ),
  );
  for (const name of ["react", "app"]) {
    const text = `(window.ran ??= []).push("${name}")`;
    answers.set(
      `/assets/${name}.js`,
      () => new Response(text, { headers: { "content-type": "text/javascript" } }),
    );
  }
  answers.set("/turns", html(`<!doctype html><head>${take("html", "/assets/react.js")}</head>`));
  answers.set(
    "/dates",
    html(
      `<!doctype html><script>const { DateTimeFormat } = Intl; Intl.DateTimeFormat = function (...given) { window.made = (window.made ?? 0) + 1; return new DateTimeFormat(...given); }</script>${take("html", "requestIdleCallback")}`,
    ),
  );
  await visit("/turns");
  equal(await page.evaluate(() => (window as { ran?: string[] }).ran), ["react", "app"], "Turns");
  await visit("/dates");
  await page.waitForFunction(() => (window as { made?: number }).made === 1);
  // Under the strict policy that is meant, with the files that were written, and an app that does not load.
  answers.delete("/assets/app.js");
  const refused: string[] = [];
  page.on("console", (message) => {
    if (/script-src/.test(message.text())) refused.push(message.text());
  });
  for (const name of short) {
    const text = await Bun.file(join(app, "dist", name)).text();
    answers.set(name, () => new Response(text, { headers: { "content-type": "text/javascript" } }));
  }
  answers.set(
    "/apart",
    () =>
      new Response(apart.page, {
        headers: { "content-type": "text/html", "content-security-policy": "script-src 'self'" },
      }),
  );
  await visit("/apart");
  equal(await page.evaluate(() => document.documentElement.dataset.pgMode), "light", "Theme");
  await page.getByRole("alert").waitFor();
  equal(refused, [], "Scripts that the policy refused");
  problems.length = 0;
  await visit("/theme");
  equal(await page.evaluate(() => document.documentElement.dataset.pgMode), "dark", "Mode");
  await visit("/static");
  const button = page.getByRole("button", { name: "Sign in" });
  equal((await button.boundingBox())?.height, 32, "Height of the button");
  await visit("/prose");
  const text = await page.getByRole("main").evaluate((main) => {
    const { left, right } = main.getBoundingClientRect();
    const [heading, cell] = [main.querySelector("h1"), main.querySelector("tbody th")];
    if (!heading || !cell) throw new Error("The text is not there");
    return {
      isCentered: Math.abs(left - (innerWidth - right)) < 1,
      heading: getComputedStyle(heading).fontSize,
      line: getComputedStyle(cell).borderBottomWidth,
    };
  });
  equal(text, { isCentered: true, heading: "26px", line: "1px" }, "Running text");
  asked.length = 0;
  await visit("/preload");
  await page.waitForFunction(() => "data" in window);
  equal(asked.filter((path) => path === "/api/overview").length, 1, "Requests for the data");

  // A copy in place of an install. Bun gets the settings as printed, and Vite's starter gets them added.
  const settings = take("json", '"paths"');
  const config = take("ts", "resolve: { alias:");
  const commands = [...readme.matchAll(/`(bun vendor\/pergola\/[^`]+)`/g)].map(
    ([, line = ""]) => line,
  );
  equal(commands.length, 2, "Commands of a copy");
  const [byBun, byVite] = await Promise.all([
    makeApp(join(FIXTURES, "guide"), join(work, "by-bun")),
    makeApp(join(FIXTURES, "starters/vite"), join(work, "by-vite")),
  ]);
  for (const copy of [byBun, byVite]) {
    await mkdir(join(copy, "vendor"));
    await run(["tar", "-xzf", archive, "-C", join(copy, "vendor")], work);
  }
  for (const name of ["App.tsx", "main.tsx", "app.css", "theme.css"]) {
    await Bun.write(join(byBun, "src", name), Bun.file(join(app, "src", name)));
  }
  await Bun.write(join(byBun, "tsconfig.json"), settings);
  const own = join(byVite, "tsconfig.app.json");
  const { compilerOptions, ...others } = Bun.JSONC.parse(await Bun.file(own).text()) as {
    compilerOptions: object;
  };
  await Bun.write(
    own,
    JSON.stringify({
      ...others,
      compilerOptions: { ...compilerOptions, ...JSON.parse(settings).compilerOptions },
    }),
  );
  await Bun.write(join(byVite, "vite.config.ts"), config);
  await Promise.all([
    run(
      [
        bun,
        "build",
        "src/main.tsx",
        "--target",
        "browser",
        "--outdir",
        "built",
        "--external",
        "*.woff2",
      ],
      byBun,
    ).then(() => inTerminal(commands.join("\n"), byBun)),
    run([bun, TSC, "-b"], byVite).then(() =>
      run([bun, VITE, "build", "--logLevel", "error"], byVite),
    ),
  ]);

  if (blocks.length > 0) {
    const left = blocks.map(({ where, text }) => `${where}\n${text}`).join("\n");
    throw new Error(`Nothing runs these blocks. Add a step to tools/check-docs.ts:\n${left}`);
  }
  console.log("ok   every block of README.md and LOADING.md, as it is printed");
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await browser.close();
  await server.stop(true);
  await rm(work, { recursive: true, force: true });
}
