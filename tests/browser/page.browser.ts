import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { join } from "node:path";
import type { Browser, Page } from "playwright-core";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { AppShell, Page as ItemPage, Tabs } from "../../index";
import { type DrawnPage, drawPage, type PageOptions, strictMarkup } from "../../page";
import { app } from "../fixtures/drawn/app";
import { Forms } from "../fixtures/drawn/formApp";
import { table } from "../fixtures/drawn/tableApp";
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

test("styles with the line ends of Windows still have the hash that the browser takes", async () => {
  for (const end of ["\r\n", "\r", "\n"]) {
    const css = ["p{color:red}", "p{font-size:45px}", ""].join(end);
    const { html, hashes } = await drawPage({
      app: "",
      title: "a",
      css,
      scripts: [],
      head: "<p>a</p>",
    });
    const page = await browser.newPage();
    await page.route("**/*", (route) =>
      route.fulfill({
        contentType: "text/html",
        headers: {
          "content-security-policy": `default-src 'none'; script-src ${hashes.script}; style-src ${hashes.style}`,
        },
        body: html,
      }),
    );
    await page.goto(new URL("/lines", server.url).href);
    expect(await page.locator("p").evaluate((one) => getComputedStyle(one).fontSize)).toBe("45px");
    await page.close();
  }
});

describe("forms, until React has taken over", () => {
  let entry = "";
  let drawn: DrawnPage;
  beforeAll(async () => {
    const built = await Bun.build({
      entrypoints: [join(ROOT, "tests/fixtures/drawn/form.tsx")],
      target: "browser",
      format: "esm",
      define: { "process.env.NODE_ENV": '"production"' },
    });
    entry = (await built.outputs[0]?.text()) ?? "";
    drawn = await drawPage({
      app: createElement(Forms),
      title: "a",
      scripts: ["/entry.js", "/own.js"],
    });
  });
  /** The page, and what lets its script come. `files` replaces a script. */
  async function visit(how: string, files: Record<string, string> = {}, policy = "") {
    const page = await browser.newPage();
    let send = () => {};
    const wanted = new Promise<void>((resolve) => {
      send = resolve;
    });
    await page.route("**/*", async (route) => {
      const { pathname } = new URL(route.request().url());
      if (pathname.endsWith(".js")) {
        await wanted;
        const body = files[pathname] ?? (pathname === "/entry.js" ? entry : "");
        return route.fulfill({ contentType: "text/javascript", body });
      }
      return route.fulfill({
        contentType: "text/html",
        headers: { "content-security-policy": `${policy}script-src 'self' ${drawn.hashes.script}` },
        body: drawn.html.replace("</head>", '<script src="/other.js" defer></script></head>'),
      });
    });
    await page.goto(new URL(`/form?how=${how}`, server.url).href, { waitUntil: "commit" });
    await page.getByLabel("Name").waitFor();
    return { page, send };
  }
  const early = async (page: Page) => {
    for (const name of ["Name", "Search"]) {
      await page.getByLabel(name).fill("early");
      await page.getByLabel(name).press("Enter");
    }
    await page.waitForTimeout(80);
    expect(new URL(page.url()).pathname).toBe("/form");
  };
  const alerts = (page: Page) => page.getByRole("alert").count();

  test("nothing is sent before, and everything as usual after", async () => {
    for (const policy of ["form-action 'none'; ", ""]) {
      const { page, send } = await visit("well", {}, policy);
      // The app's script has loaded by this event, and React has not taken over yet.
      await page.evaluate(() => {
        const [first, second] = document.forms;
        document.addEventListener("DOMContentLoaded", () => {
          first?.requestSubmit();
          second?.requestSubmit();
        });
      });
      await early(page);
      send();
      await page.waitForFunction(() => document.readyState === "complete");
      await page.waitForTimeout(80);
      expect(new URL(page.url()).pathname).toBe("/form");
      await page.getByLabel("Name").fill("later");
      await page.getByLabel("Name").press("Enter");
      await page.waitForFunction(() =>
        document.querySelector("output")?.textContent?.endsWith("later"),
      );
      expect(await alerts(page)).toBe(0);
      if (policy === "") {
        await page.getByLabel("Search").press("Enter");
        await page.waitForURL("**/sent?search=early");
      }
      await page.close();
    }
  });

  test("a start that waits holds them for as long, and says nothing of a failure", async () => {
    const { page, send } = await visit("waits");
    send();
    await page.waitForFunction(() => "go" in window);
    await early(page);
    expect(await alerts(page)).toBe(0);
    await page.evaluate(() => (window as unknown as { go: () => void }).go());
    await page.waitForFunction(() =>
      Object.keys(document.forms[0] ?? {}).some((key) => key.startsWith("__react")),
    );
    await page.getByLabel("Name").press("Enter");
    await page.waitForFunction(() => document.querySelector("output")?.textContent === "early");
    await page.close();
  });

  test.each([
    ["throws before it begins", "throws", {}],
    ["is no script that this browser can read", "well", { "/entry.js": "let let = 1;" }],
    [
      "needs a file that throws",
      "well",
      { "/own.js": "throw new Error('own');", "/entry.js": 'import "/own.js";' },
    ],
    ["breaks as it draws the page", "crashes", {}],
    ["reports that it cannot start", "reports", {}],
  ])("an entry that %s: the page says so, and still sends nothing", async (_, how, files) => {
    const { page, send } = await visit(how, files as Record<string, string>);
    send();
    const alert = page.getByRole("alert");
    await alert.waitFor();
    expect(await alert.textContent()).toBe("This page did not load completely. Reload");
    if (how !== "crashes") await early(page);
    await page.close();
  });

  test("another script that throws is not taken for the app", async () => {
    const { page, send } = await visit("waits", { "/other.js": "throw new Error('other');" });
    send();
    await page.waitForFunction(() => "go" in window);
    await page.waitForTimeout(100);
    expect(await alerts(page)).toBe(0);
    await page.close();
  });
});

/** A drawn page whose script fails until `mend()`, under a policy that allows nothing else. */
async function broken(options: Partial<PageOptions> = {}, head = "") {
  const form = createElement(
    "form",
    { action: "/sent" },
    createElement("input", { "aria-label": "Name" }),
  );
  const { html, hashes } = await drawPage({
    app: form,
    title: "a",
    css: "body{margin:0}",
    scripts: ["/app.js"],
    head,
    ...options,
  });
  const page = await browser.newPage();
  const refused: string[] = [];
  page.on("console", (message) => {
    if (message.text().includes("Security Policy")) refused.push(message.text());
  });
  let works = false;
  await page.route("**/*", (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/app.js" && works) {
      return route.fulfill({ contentType: "text/javascript", body: "window.started = true;" });
    }
    if (pathname.endsWith(".js")) return route.fulfill({ status: 404, body: "" });
    const policy = `default-src 'none'; script-src 'self' ${hashes.script}; style-src ${hashes.style}`;
    return route.fulfill({
      contentType: "text/html",
      headers: { "content-security-policy": policy },
      body: html,
    });
  });
  await page.goto(new URL("/broken", server.url).href);
  const mend = () => {
    works = true;
  };
  return { page, refused, mend };
}

test("a page whose script does not load says so, and can be loaded again", async () => {
  const { page, refused, mend } = await broken();
  const alert = page.getByRole("alert");
  expect(await alert.textContent()).toBe("This page did not load completely. Reload");
  expect((await alert.boundingBox())?.y).toBe(0);
  expect(await alert.evaluate((one) => getComputedStyle(one).padding)).not.toBe("0px");
  // Nothing answers for the form, and the browser would write what is in it into the address.
  await page.getByLabel("Name").press("Enter");
  await page.waitForTimeout(100);
  expect(new URL(page.url()).pathname).toBe("/broken");
  mend();
  await page.getByRole("link", { name: "Reload" }).click();
  await page.waitForFunction(() => "started" in window);
  expect(await page.getByRole("alert").count()).toBe(0);
  expect(refused).toEqual([]);
  await page.close();
});

test("the words for that are the app's, and none come for a script that is not the app's", async () => {
  const words = { text: "Halb </script> geladen.", reload: "Neu laden" };
  const own = await broken({ loadFailed: words });
  expect(await own.page.getByRole("alert").textContent()).toBe(`${words.text} ${words.reload}`);
  await own.page.close();
  const off = await broken({ loadFailed: false });
  expect(await off.page.getByRole("alert").count()).toBe(0);
  // An app may say it in its own way, such as in the place of a form that does nothing.
  const isMarked = (page: Page) =>
    page.evaluate(() => document.documentElement.hasAttribute("data-pg-failed"));
  expect(await isMarked(off.page)).toBe(true);
  off.mend();
  await off.page.reload();
  await off.page.waitForFunction(() => "started" in window);
  expect(await isMarked(off.page)).toBe(false);
  await off.page.getByLabel("Name").press("Enter");
  await off.page.waitForTimeout(100);
  expect(new URL(off.page.url()).pathname).toBe("/broken");
  await off.page.close();
  const other = await broken({}, '<script src="/other.js" defer></script>');
  other.mend();
  await other.page.reload();
  await other.page.waitForFunction(() => "started" in window);
  expect(await other.page.getByRole("alert").count()).toBe(0);
  await other.page.close();
});

test("a sidebar that the reader folded is folded before the script, and stays so", async () => {
  for (const [stored, width] of [
    ["true", 52],
    ["false", 200],
    [null, 200],
  ] as const) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const problems: string[] = [];
    page.on("console", (message) => {
      if (["error", "warning"].includes(message.type())) problems.push(message.text());
    });
    await page.addInitScript((value) => {
      if (value !== null) localStorage.setItem("pergola.sidebar", value);
    }, stored);
    await page.goto(new URL("inside", server.url).href, { waitUntil: "commit" });
    const sidebar = page.locator(".pg-sidebar");
    await sidebar.waitFor();
    expect(await page.getByText("example/tools").count()).toBe(0);
    expect((await sidebar.boundingBox())?.width).toBe(width);
    await page.getByText("example/tools").waitFor();
    expect((await sidebar.boundingBox())?.width).toBe(width);
    expect(problems).toEqual([]);
    await page.close();
  }
});

/** What a page keeps free for what stays in view, inside of the shell and in the window itself. */
const kept = (page: Page) =>
  page.evaluate(() => {
    const read = (element: Element | null, name: string) =>
      element ? getComputedStyle(element).getPropertyValue(name) : "";
    const root = document.documentElement;
    return {
      content: read(document.querySelector(".pg-page-content"), "padding-bottom"),
      above: read(root, "scroll-padding-top"),
      below: read(root, "scroll-padding-bottom"),
    };
  });

test("a phone's page keeps the same room free before its script as after it", async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(new URL("inside", server.url).href, { waitUntil: "commit" });
  await page.getByRole("heading", { name: "Items", exact: true }).waitFor();
  expect(await page.getByText("example/tools").count()).toBe(0);
  const early = await kept(page);
  expect(Number.parseFloat(early.content)).toBeGreaterThan(58);
  expect(Number.parseFloat(early.below)).toBeGreaterThan(58);
  await page.getByText("example/tools").waitFor();
  expect(await kept(page)).toEqual(early);
  // A server that only writes the markup has at least the content right.
  const { parts } = await drawPage({ app, title: "Items", scripts: [] });
  const markup = parts.body.replace(/<script>.*<\/script>/s, "");
  const plain = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await plain.setContent(`<link rel="stylesheet" href="${server.url.href}app.css">${markup}`);
  await plain.waitForFunction(() => getComputedStyle(document.body).margin === "0px");
  expect((await kept(plain)).content).toBe(early.content);
  await plain.close();
  await page.close();
});

test("a drawn page says what sticks: a top bar, tabs, and neither", async () => {
  const draw = async (layout: "topbar" | "sidebar", sticky: boolean) => {
    const tabs = createElement(Tabs, {
      label: "Views",
      sticky,
      current: "all",
      tabs: [{ id: "all", label: "All", href: "#all" }],
    });
    const { html } = await drawPage({
      app: createElement(
        AppShell,
        { brand: "Lookout", layout, currentPath: "/", nav: [{ label: "Items", href: "/" }] },
        createElement(ItemPage, { title: "Items", tabs }),
      ),
      title: "Items",
      stylesheets: [`${server.url.href}app.css`],
      scripts: [],
    });
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.setContent(html);
    await page.waitForFunction(() => getComputedStyle(document.body).margin === "0px");
    const { above } = await kept(page);
    const said = await page.evaluate(() =>
      Object.keys(document.documentElement.dataset).filter((name) =>
        /^pg(Top|Bar|Tabs)/.test(name),
      ),
    );
    await page.close();
    return [Number.parseFloat(above), said];
  };
  // The strip or the bar, the line of tabs, and 12px.
  expect(await draw("sidebar", false)).toEqual([44 + 12, ["pgBar"]]);
  expect(await draw("sidebar", true)).toEqual([44 + 38 + 12, ["pgBar", "pgTabs"]]);
  expect(await draw("topbar", true)).toEqual([52 + 38 + 12, ["pgTop", "pgTabs"]]);
});

test("what a drawn page says goes when the app fails as it takes over, and stays when it does not", async () => {
  const root = JSON.stringify(join(ROOT, "index.ts"));
  const files = {
    "/frame.tsx": `import { AppShell, Page, Tabs } from ${root};
      const tabs = <Tabs label="Views" sticky current="all" tabs={[{ id: "all", label: "All", href: "#all" }]} />;
      export const frame = <AppShell brand="Lookout" layout="topbar" phoneNav="bar" nav={[{ label: "Items", href: "/" }]}
        currentPath="/"><Page title="Items" tabs={tabs} /></AppShell>;`,
    "/start.tsx": `import { Component } from "react"; import { hydrateRoot } from "react-dom/client";
      import { frame } from "/frame.tsx";
      class Boundary extends Component { state = { failed: false };
        static getDerivedStateFromError() { return { failed: true }; }
        render() { return this.state.failed ? <main>Plain</main> : this.props.children; } }
      const Fails = () => { throw new Error("no"); };
      window.drawn = new WeakRef(document.querySelector(".pg-shell"));
      hydrateRoot(document.getElementById("root"),
        <Boundary>{location.pathname === "/fails" ? <Fails /> : frame}</Boundary>, { onRecoverableError() {} });
      const root = document.getElementById("root");
      const look = () => root.querySelector("main") && (!root.querySelector(".pg-shell") || location.pathname !== "/fails")
        ? requestAnimationFrame(() => requestAnimationFrame(() => { window.isReady = true; })) : requestAnimationFrame(look);
      look();`,
  };
  const built = await Bun.build({
    entrypoints: ["/start.tsx", "/frame.tsx"],
    files,
    root: ROOT,
    target: "browser",
    naming: "[name].[ext]",
    define: { "process.env.NODE_ENV": '"production"' },
  });
  const script = await built.outputs.find(({ path }) => path.endsWith("start.js"))?.text();
  const nav = [{ label: "Items", href: "/" }];
  const tabs = createElement(Tabs, {
    label: "Views",
    sticky: true,
    current: "all",
    tabs: [{ id: "all", label: "All", href: "#all" }],
  });
  const { html } = await drawPage({
    app: createElement(
      AppShell,
      { brand: "Lookout", layout: "topbar", phoneNav: "bar", nav, currentPath: "/" },
      createElement(ItemPage, { title: "Items", tabs }),
    ),
    title: "Items",
    scripts: ["/start.js"],
  });
  for (const [path, left] of [
    ["fails", []],
    ["works", ["pgTop", "pgBar"]],
  ] as const) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.route("**/*", (route) =>
      route.request().url().endsWith("/start.js")
        ? route.fulfill({ contentType: "text/javascript", body: script ?? "" })
        : route.fulfill({ contentType: "text/html", body: html }),
    );
    await page.goto(new URL(path, server.url).href);
    await page.waitForFunction(() => "isReady" in window);
    const said = await page.evaluate(() =>
      Object.keys(document.documentElement.dataset).filter((name) =>
        /^pg(Top|Bar|Tabs)/.test(name),
      ),
    );
    expect([path, said]).toEqual([path, [...left]]);
    // What was drawn is let go once it is replaced.
    const cdp = await page.context().newCDPSession(page);
    for (let time = 0; time < 3; time += 1) await cdp.send("HeapProfiler.collectGarbage");
    const isKept = await page.evaluate(
      () => (window as unknown as { drawn: WeakRef<Element> }).drawn.deref() !== undefined,
    );
    expect([path, isKept]).toEqual([path, path === "works"]);
    await page.close();
  }
});

test("the parts of a drawn page work in a page that the app's own build made", async () => {
  const { parts, hashes } = await drawPage({ app, title: "Items", scripts: ["/app.js"] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.route("**/own", (route) =>
    route.fulfill({
      contentType: "text/html",
      headers: {
        "content-security-policy": `default-src 'none'; script-src 'self' ${hashes.script}; style-src 'self'; connect-src 'self'`,
      },
      body: `<!doctype html><head>${parts.head}<link rel="stylesheet" href="/app.css"><script type="module" src="/app.js" fetchpriority="low"></script></head><body>${parts.body}</body>`,
    }),
  );
  await page.goto(new URL("own", server.url).href, { waitUntil: "commit" });
  await page.getByRole("heading", { name: "Items", exact: true }).waitFor();
  expect(await page.getByText("example/tools").count()).toBe(0);
  await page.getByText("example/tools").waitFor();
  await page.close();
});

test("an address in the styles that the page would look for in the wrong place is refused", () => {
  const page = { app: null, title: "", scripts: [] };
  for (const url of ["./fonts/a.woff2", "fonts/a.woff2", "'../a.png'", '"a.png"']) {
    expect(drawPage({ ...page, css: `a{src:url(${url})}` })).rejects.toThrow("start with a slash");
  }
  for (const url of [
    "/a.woff2",
    '"/a.png"',
    "data:image/png;base64,AA",
    "https://example.com/a",
    "#a",
  ]) {
    expect(drawPage({ ...page, css: `a{src:url(${url})}` })).resolves.toBeTruthy();
  }
});

test("a table that an app's own server draws has its widths before the script and after", async () => {
  const built = await Bun.build({
    entrypoints: [join(ROOT, "tests/fixtures/drawn/table.tsx"), join(ROOT, "styles.css")],
    target: "browser",
    define: { "process.env.NODE_ENV": '"production"' },
  });
  const text = (end: string) => built.outputs.find(({ path }) => path.endsWith(end))?.text();
  const [script = "", css = ""] = await Promise.all([text(".js"), text(".css")]);
  const widths = async (policy: string | null, body: string) => {
    const page = await browser.newPage({ viewport: { width: 1000, height: 600 } });
    const problems: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") problems.push(message.text());
    });
    let send = () => {};
    const asked = new Promise<void>((resolve) => {
      send = resolve;
    });
    await page.route("**/*", async (route) => {
      const { pathname } = new URL(route.request().url());
      if (pathname === "/table.css") return route.fulfill({ contentType: "text/css", body: css });
      if (pathname === "/table.js") {
        await asked;
        return route.fulfill({ contentType: "text/javascript", body: script });
      }
      return route.fulfill({
        contentType: "text/html",
        headers: policy ? { "content-security-policy": policy } : {},
        body: `<!doctype html><link rel="stylesheet" href="/table.css"><div id="root">${body}`,
      });
    });
    await page.goto(new URL("/table", server.url).href, { waitUntil: "commit" });
    const read = () =>
      page
        .locator("tbody tr:first-child > *")
        .evaluateAll((cells) =>
          cells.map((cell) => Math.round(cell.getBoundingClientRect().width)),
        );
    await page.locator("tbody tr").first().waitFor();
    const before = await read();
    send();
    await page.locator("[data-ready]").waitFor({ state: "attached" });
    const after = await read();
    await page.close();
    return { before, after, problems };
  };
  const plain = renderToString(table);
  const end = '</div><script type="module" src="/table.js"></script>';
  const right = await widths(null, plain + end);
  expect(new Set(right.before).size).toBe(3);
  const refused = await widths(
    "default-src 'none'; script-src 'self'; style-src 'self'",
    plain + end,
  );
  expect(refused.after).not.toEqual(right.before);
  const { markup, script: setStyles, hash } = strictMarkup(plain);
  const policy = `default-src 'none'; script-src 'self' ${hash}; style-src 'self'`;
  const strict = await widths(policy, `${markup}</div>${setStyles}${end.slice(6)}`);
  expect(strict).toEqual({ before: right.before, after: right.before, problems: [] });
});

test("styles that would end their own tag are refused", async () => {
  const page = { app: null, title: "", css: "a{content:'</style>'}", scripts: [] };
  expect(drawPage(page)).rejects.toThrow("end its own tag");
});
