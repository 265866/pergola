import { afterAll, beforeAll, expect, test } from "bun:test";
import { join } from "node:path";
import type { Browser } from "playwright-core";
import { drawPage } from "../../page";
import { app } from "../fixtures/drawn/app";
import { launch } from "./harness";

const ROOT = join(import.meta.dir, "../..");
let browser: Browser;
let server: Bun.Server<undefined>;
const asked: string[] = [];

beforeAll(async () => {
  const build = async (file: string, mode: "production" | "development") => {
    const built = await Bun.build({
      entrypoints: [join(ROOT, file)],
      target: "browser",
      define: { "process.env.NODE_ENV": JSON.stringify(mode) },
      jsx: { runtime: "automatic", development: false },
    });
    return (await built.outputs[0]?.text()) ?? "";
  };
  const main = "tests/fixtures/drawn/main.tsx";
  const [script, development, css] = await Promise.all([
    build(main, "production"),
    build(main, "development"),
    build("styles.css", "production"),
  ]);
  const theme = { storageKey: "drawn.theme" };
  const options = { app, title: "Items & more", scripts: ["/app.js"], data: ["/api/items"], theme };
  const [inside, beside, dev] = await Promise.all([
    drawPage({ ...options, css }),
    drawPage({ ...options, stylesheets: ["/app.css"] }),
    drawPage({ ...options, css, scripts: ["/dev.js"] }),
  ]);
  expect(beside.hashes.style).toBe("");
  const policy = (style: string, script: string) =>
    `default-src 'none'; script-src 'self' ${script}; style-src ${style}; connect-src 'self'`;
  const pages: Record<string, { html: string; policy: string }> = {
    "/inside": { html: inside.html, policy: policy(inside.hashes.style, inside.hashes.script) },
    "/beside": { html: beside.html, policy: policy("'self'", beside.hashes.script) },
    "/dev": { html: dev.html, policy: policy(dev.hashes.style, dev.hashes.script) },
  };
  for (const { html } of [inside, beside]) expect(html).not.toMatch(/<[^<>]* style=/);
  server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      const { pathname } = new URL(request.url);
      asked.push(pathname);
      if (pathname === "/api/items") return Response.json(["example/tools"]);
      if (pathname === "/dev.js") {
        return new Response(development, { headers: { "content-type": "text/javascript" } });
      }
      if (pathname === "/app.js") {
        // Long enough to see the page as it is before the script.
        await Bun.sleep(400);
        return new Response(script, { headers: { "content-type": "text/javascript" } });
      }
      if (pathname === "/app.css") {
        return new Response(css, { headers: { "content-type": "text/css" } });
      }
      const page = pages[pathname];
      if (!page) return new Response(null, { status: 404 });
      return new Response(page.html, {
        headers: { "content-type": "text/html", "content-security-policy": page.policy },
      });
    },
  });
  browser = await launch();
});
afterAll(async () => {
  await browser?.close();
  await server?.stop(true);
});

test("a page drawn ahead shows its frame before the script, which then takes it over", async () => {
  for (const [path, viewport] of [
    ["inside", { width: 1280, height: 800 }],
    ["inside", { width: 390, height: 844 }],
    ["beside", { width: 1280, height: 800 }],
  ] as const) {
    asked.length = 0;
    const page = await browser.newPage({ viewport, colorScheme: "dark" });
    const problems: string[] = [];
    page.on("console", (message) => {
      if (["error", "warning"].includes(message.type())) problems.push(message.text());
    });
    page.on("pageerror", (error) => problems.push(error.message));
    await page.addInitScript(() => {
      if (!localStorage.getItem("drawn.theme")) localStorage.setItem("drawn.theme", "light");
    });
    await page.goto(new URL(path, server.url).href, { waitUntil: "commit" });
    const heading = page.getByRole("heading", { name: "Items", exact: true });
    await heading.waitFor();
    expect(await page.getByText("example/tools").count()).toBe(0);
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
      "rgb(255, 255, 255)",
    );
    const early = await heading.boundingBox();
    const fill = page.locator(".pg-progress-fill, .pg-progress-bar").first();
    const filled = await fill.boundingBox();
    expect(filled?.width).toBeGreaterThan(50);
    expect(await page.locator("[data-pg-style]").count()).toBe(0);
    const same = await heading.elementHandle();

    await page.getByText("example/tools").waitFor();
    await page.getByRole("button", { name: "Pressed 0" }).click();
    await page.getByRole("button", { name: "Pressed 1" }).waitFor();
    expect(await heading.boundingBox()).toEqual(early);
    expect((await fill.boundingBox())?.width).toBe(filled?.width as number);
    expect(await heading.evaluate((element, before) => element === before, same)).toBe(true);
    expect(await page.title()).toContain("Items");
    expect(asked.filter((path) => path === "/api/items")).toHaveLength(1);
    expect(problems).toEqual([]);
    await page.close();
  }
});

test("React in development finds no difference but how a style is written", async () => {
  const page = await browser.newPage();
  const problems: string[] = [];
  page.on("console", (message) => {
    if (["error", "warning"].includes(message.type())) problems.push(message.text());
  });
  await page.goto(new URL("/dev", server.url).href);
  await page.getByText("example/tools").waitFor();
  const changed = problems.join("\n").match(/^ *[+-] {2,}.*$/gm) ?? [];
  expect(changed.length).toBeGreaterThan(0);
  expect(changed.filter((line) => !/^ *[+-] +style=\{\{/.test(line))).toEqual([]);
  expect(problems).toHaveLength(1);
  await page.close();
});

test("styles that would end their own tag are refused", async () => {
  const page = { app: null, title: "", css: "a{content:'</style>'}", scripts: [] };
  expect(drawPage(page)).rejects.toThrow("end its own tag");
});
