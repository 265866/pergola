import { afterAll, beforeAll, beforeEach, expect, test } from "bun:test";
import { join } from "node:path";
import type { Browser } from "playwright-core";
import { launchEngine } from "./harness";

/** Code that a page fetches only once it needs it: the menu of a page's actions. */

let browser: Browser;
let server: Bun.Server<undefined>;
/** Scripts that were asked for after the first. */
let asked: string[] = [];
let answer: () => Promise<boolean> = async () => true;

beforeAll(async () => {
  const root = join(import.meta.dir, "../..");
  const built = await Bun.build({
    entrypoints: ["/entry.tsx"],
    files: {
      "/entry.tsx": `
        import { createRoot } from "react-dom/client";
        import { AppShell, Page } from ${JSON.stringify(join(root, "index.ts"))};
        const act = (id) => ({ id, label: id, onSelect: () => Object.assign(window, { did: id }) });
        const actions = location.pathname === "/none" ? [act("Only")] : ["Check", "Copy", "Move", "Rename", "Erase"].map(act);
        createRoot(document.body).render(
          <AppShell brand="Lookout" currentPath="/"><Page title="Item" actions={actions} /></AppShell>);`,
    },
    root,
    target: "browser",
    splitting: true,
    define: { "process.env.NODE_ENV": '"production"' },
  });
  const styles = await Bun.build({ entrypoints: [join(root, "styles.css")] });
  const files = new Map(
    [...built.outputs, ...styles.outputs].map((file) => [
      file.path.slice(file.path.lastIndexOf("/")),
      file,
    ]),
  );
  const [entry] = built.outputs.filter(({ kind }) => kind === "entry-point");
  const first = entry?.path.slice(entry.path.lastIndexOf("/"));
  const early = [...((await entry?.text()) ?? "").matchAll(/from\s*"\.(\/[^"]+)"/g)].map(
    ([, name]) => name,
  );
  server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request) {
      const { pathname } = new URL(request.url);
      const file = files.get(pathname);
      if (file) {
        if (pathname.endsWith(".js") && pathname !== first && !early.includes(pathname)) {
          asked.push(pathname);
          if (!(await answer())) return new Response("gone", { status: 404 });
        }
        return new Response(file);
      }
      return new Response(
        `<!doctype html><title>Item</title><link rel="stylesheet" href="/styles.css"><body></body><script type="module" src="${first}"></script>`,
        { headers: { "Content-Type": "text/html" } },
      );
    },
  });
  browser = await launchEngine();
});
afterAll(async () => {
  await browser?.close();
  await server?.stop(true);
});
beforeEach(() => {
  asked = [];
  answer = async () => true;
});

const open = async (path: string) => {
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  await page.goto(new URL(path, server.url).href);
  await page.getByRole("heading", { name: "Item" }).waitFor();
  return page;
};

test("a page whose actions are all buttons fetches no menu", async () => {
  const page = await open("/none");
  await page.getByRole("button", { name: "Only" }).waitFor();
  await page.waitForLoadState("networkidle");
  expect(asked).toEqual([]);
  await page.close();
});

test("the button of a menu is there before the menu, stays the same one, and moves nothing", async () => {
  let come = (_: boolean) => {};
  answer = () =>
    new Promise((resolve) => {
      come = resolve;
    });
  const page = await open("/");
  const button = page.getByRole("button", { name: "More actions" });
  const drawn = await button.boundingBox();
  await button.evaluate((element) => Object.assign(element, { isFirst: true }));
  expect(await button.getAttribute("aria-haspopup")).toBe("menu");
  while (asked.length === 0) await Bun.sleep(5);
  // Pressed before it can open: it opens when it can.
  await button.press("Enter");
  expect(await button.getAttribute("aria-expanded")).toBe("true");
  expect(await page.getByRole("menu").count()).toBe(0);
  come(true);
  await page.getByRole("menu", { name: "More actions" }).waitFor();
  expect(await page.evaluate(() => document.activeElement?.textContent)).toBe("Rename");
  await page.keyboard.press("Enter");
  expect(await page.evaluate(() => (window as unknown as { did: string }).did)).toBe("Rename");
  expect(await button.boundingBox()).toEqual(drawn);
  expect(await button.evaluate((element) => "isFirst" in element)).toBe(true);
  // From now on it opens at once, with one press, a move and letting go.
  await button.hover();
  await page.mouse.down();
  expect(await page.getByRole("menuitem").count()).toBe(2);
  await page.mouse.up();
  await page.close();
});

test("a menu that cannot be fetched closes, and another press tries again", async () => {
  answer = async () => false;
  const page = await open("/");
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  const button = page.getByRole("button", { name: "More actions" });
  await page.waitForLoadState("networkidle");
  expect(errors).toEqual([]);
  await button.click();
  await page.waitForFunction(
    () => document.querySelector('[aria-haspopup="menu"][aria-expanded="true"]') === null,
  );
  // The app's own report of errors hears of it.
  expect(errors).toHaveLength(1);
  // Chromium asks for the file again. The others keep what they were told until the page is loaded anew.
  if (browser.browserType().name() === "chromium") {
    answer = async () => true;
    await button.click();
    await page.getByRole("menu", { name: "More actions" }).waitFor();
  }
  await page.close();
});
