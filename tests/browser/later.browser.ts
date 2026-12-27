import { afterAll, beforeAll, beforeEach, expect, test } from "bun:test";
import { join } from "node:path";
import type { Browser, Page } from "playwright-core";
import { launchEngine } from "./harness";

/**
 * Code that a page fetches once it needs it, or has nothing else to do: the menu of a page's actions, what keeps
 * toasts off a dialog, and the window for what could not be copied.
 */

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
        import { useState } from "react";
        import { createRoot } from "react-dom/client";
        import { AppShell, CopyButton, Page, toast, ToastHost } from ${JSON.stringify(join(root, "index.ts"))};
        const act = (id) => ({ id, label: id, onSelect: () => Object.assign(window, { did: id }) });
        const many = ["Check", "Copy", "Move", "Rename", "Erase"].map(act);
        const App = () => {
          const [actions, setActions] = useState(location.pathname === "/none" ? [act("Only")] : many);
          const [locked, setLocked] = useState();
          Object.assign(window, { toast, more: () => setActions(many), lock: () => setLocked("Locked") });
          return (
            <AppShell brand="Lookout" currentPath="/">
              <Page title="Item" actions={actions}>
                <CopyButton value="abc" />
                <div><CopyButton label="Copy key" value={() => window.secret()} quiet disabledReason={locked} /></div>
                <input aria-label="Name" />
              </Page>
              {location.pathname === "/toasts" ? <ToastHost /> : null}
            </AppShell>);
        };
        createRoot(document.body).render(<App />);`,
    },
    root,
    target: "browser",
    splitting: true,
    // Vite chooses this by itself.
    conditions: ["pergola-late"],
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
  await page.getByRole("heading", { name: "Item" }).waitFor({ state: "attached" });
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
  const { promise, resolve: come } = Promise.withResolvers<boolean>();
  answer = () => promise;
  const page = await open("/");
  const button = page.getByRole("button", { name: "More actions" });
  const drawn = await button.boundingBox();
  await button.evaluate((element) => Object.assign(element, { isFirst: true }));
  expect(await button.getAttribute("aria-haspopup")).toBe("menu");
  while (asked.length === 0) await Bun.sleep(5);
  // Pressed before it can open: it opens when it can. Until then nothing is said to be open.
  await button.press("Enter");
  expect(await button.getAttribute("aria-expanded")).toBe("false");
  expect(await button.getAttribute("aria-controls")).toBeNull();
  expect(await page.getByRole("menu").count()).toBe(0);
  come(true);
  await page.getByRole("menu", { name: "More actions" }).waitFor();
  expect(await button.getAttribute("aria-expanded")).toBe("true");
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

test("a menu that comes late takes nothing from a reader who has gone on", async () => {
  for (const leave of ["Escape", "focus", "press", "type"] as const) {
    const { promise, resolve: come } = Promise.withResolvers<boolean>();
    asked = [];
    answer = () => promise;
    const page = await open("/");
    const field = page.getByRole("textbox", { name: "Name" });
    while (asked.length === 0) await Bun.sleep(5);
    if (leave === "type") {
      // A press of the mouse leaves the focus in the field.
      await field.focus();
      await page.getByRole("button", { name: "More actions" }).click();
      expect(await field.evaluate((element) => element === document.activeElement)).toBe(true);
      await page.keyboard.type("Ada");
    } else await page.getByRole("button", { name: "More actions" }).press("Enter");
    if (leave === "Escape") await page.keyboard.press("Escape");
    if (leave === "press") await page.mouse.click(600, 500);
    if (leave === "focus") {
      await field.focus();
      await page.keyboard.type("Ada");
    }
    const before = await page.evaluate(() => document.activeElement?.tagName);
    come(true);
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(150);
    expect([leave, await page.getByRole("menu").count()]).toEqual([leave, 0]);
    expect(await page.evaluate(() => document.activeElement?.tagName)).toBe(before);
    if (leave === "focus" || leave === "type") {
      await page.keyboard.type("r");
      await page.keyboard.press("Enter");
      expect(await field.inputValue()).toBe("Adar");
    }
    expect(await page.evaluate(() => "did" in window)).toBe(false);
    // Another press opens it.
    await page.getByRole("button", { name: "More actions" }).press("Enter");
    await page.getByRole("menu").waitFor();
    await page.close();
  }
}, 20_000);

test("a page fetches its menu ahead, so one that comes after an update of the app still opens", async () => {
  const page = await open("/none");
  await page.waitForTimeout(1500);
  expect(asked).toEqual([]);
  while (asked.length === 0) await Bun.sleep(50);
  await page.waitForTimeout(300);
  const ahead = asked.length;
  answer = async () => false;
  await page.evaluate(() => (window as unknown as { more(): void }).more());
  await page.getByRole("button", { name: "More actions" }).click();
  await page.getByRole("menu", { name: "More actions" }).waitFor();
  expect(asked).toHaveLength(ahead);
  await page.close();
}, 15_000);

test("a menu whose file is gone says so and offers to reload, once for each press", async () => {
  answer = async () => false;
  const page = await open("/");
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  const button = page.getByRole("button", { name: "More actions" });
  await page.waitForLoadState("networkidle");
  expect(errors).toEqual([]);
  const message = page.getByRole("alert").filter({ hasText: "Could not load" });
  expect(await message.count()).toBe(0);
  await button.click();
  await message.waitFor();
  const box = await message.boundingBox();
  expect(box?.height).toBeGreaterThan(20);
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(720);
  // The app's own report of errors hears of it, and nothing asks again by itself.
  const before = asked.length;
  await page.waitForTimeout(500);
  expect(asked).toHaveLength(before);
  expect(errors).toHaveLength(1);
  await message.getByRole("button", { name: "Dismiss" }).click();
  await message.waitFor({ state: "detached" });
  expect(await button.getAttribute("aria-expanded")).toBe("false");

  await button.click();
  await message.waitFor();
  answer = async () => true;
  await Promise.all([
    page.waitForEvent("load"),
    message.getByRole("button", { name: "Reload the page" }).click(),
  ]);
  await button.click();
  await page.getByRole("menu", { name: "More actions" }).waitFor();
  expect(await message.count()).toBe(0);
  await page.close();
});

/** Neither way to copy is allowed, and what "Copy key" copies is made anew, so that no script holds it. */
const refuse = (page: Page) =>
  page.evaluate(() => {
    const no = () => Promise.reject(new Error("refused"));
    Object.defineProperty(navigator, "clipboard", { value: { writeText: no } });
    document.execCommand = () => false;
    Object.assign(window, { secret: () => ["sesame", 20, 26].join("-") });
  });

/** Whether any of the page's objects still has the text. Only Chromium tells. */
async function keeps(page: Page, text: string): Promise<boolean> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("HeapProfiler.enable");
  await cdp.send("HeapProfiler.collectGarbage");
  let heap = "";
  cdp.on("HeapProfiler.addHeapSnapshotChunk", ({ chunk }) => {
    heap += chunk;
  });
  await cdp.send("HeapProfiler.takeHeapSnapshot", {});
  return heap.includes(text);
}
const onChromium = test.if((process.env.PERGOLA_ENGINE ?? "chromium") === "chromium");

test("what says that the window is gone stays in view, beside a button that does not", async () => {
  answer = async () => false;
  const page = await open("/");
  await refuse(page);
  await page.getByRole("button", { name: "Copy key" }).click();
  const message = page.getByRole("alert").filter({ hasText: "Could not load" });
  await message.waitFor();
  await page.mouse.move(5, 700);
  await page.getByRole("textbox", { name: "Name" }).fill("draft");
  await page.waitForTimeout(2400);
  const isClear = () =>
    message.evaluate((element) =>
      element.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
    );
  expect(await isClear()).toBe(true);
  await message.getByRole("button", { name: "Dismiss" }).click();
  await message.waitFor({ state: "detached" });
  await page.getByRole("textbox", { name: "Name" }).focus();
  // The button is quiet again.
  await page.waitForFunction(
    () =>
      document.querySelector("[data-quiet]")?.checkVisibility({ opacityProperty: true }) === false,
  );
  await page.close();
});

onChromium(
  "neither that message nor the closed window holds what was to be copied",
  async () => {
    for (const isThere of [false, true]) {
      answer = async () => isThere;
      const page = await open("/");
      await refuse(page);
      await page.getByRole("button", { name: "Copy key" }).click();
      if (isThere) {
        const dialog = page.getByRole("dialog", { name: "Copy key" });
        expect(await dialog.getByRole("textbox").inputValue()).toBe("sesame-20-26");
        expect(await keeps(page, "sesame-20-26")).toBe(true);
        await page.waitForTimeout(2100);
        await page.keyboard.press("Escape");
        await dialog.waitFor({ state: "detached" });
      } else {
        await page.getByRole("alert").filter({ hasText: "Could not load" }).waitFor();
      }
      expect([isThere, await keeps(page, "sesame-20-26")]).toEqual([isThere, false]);
      await page.close();
    }
  },
  20_000,
);

test("a value that may not be copied by the time the window comes is not shown in it", async () => {
  const { promise, resolve: come } = Promise.withResolvers<boolean>();
  answer = () => promise;
  const page = await open("/none");
  await refuse(page);
  await page.getByRole("button", { name: "Copy key" }).click();
  while (asked.length === 0) await Bun.sleep(5);
  await page.evaluate(() => (window as unknown as { lock(): void }).lock());
  come(true);
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(150);
  expect(await page.getByRole("dialog").count()).toBe(0);
  await page.close();
});

test("a copy that fails with its window gone says so too, and later toasts still come", async () => {
  answer = async () => false;
  const page = await open("/toasts");
  await refuse(page);
  await page.getByRole("button", { name: "Copy", exact: true }).last().click();
  const message = page.getByRole("alert").filter({ hasText: "Could not load" });
  await message.waitFor();
  await message.getByRole("button", { name: "Dismiss" }).click();
  await message.waitFor({ state: "detached" });
  await page.evaluate(() =>
    (window as unknown as { toast(options: object): void }).toast({
      tone: "danger",
      title: "Could not save",
    }),
  );
  const toast = page.locator(".pg-toast").filter({ hasText: "Could not save" });
  await toast.waitFor();
  // A toast takes a press only once it has stood still.
  await page.waitForTimeout(450);
  await toast.getByRole("button", { name: "Dismiss" }).click();
  await toast.waitFor({ state: "detached" });
  await page.close();
});
