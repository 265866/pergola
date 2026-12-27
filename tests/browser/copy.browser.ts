import { afterAll, beforeAll, expect, test } from "bun:test";
import { join } from "node:path";
import type { Browser, Page } from "playwright-core";
import { launchEngine } from "./harness";

/** The browser's own clipboard, read by pasting. It runs in each engine, one page at a time: they share it. */

let browser: Browser;
let server: Bun.Server<undefined>;
beforeAll(async () => {
  const built = await Bun.build({
    entrypoints: [join(import.meta.dir, "../fixtures/copying.tsx")],
    target: "browser",
    define: { "process.env.NODE_ENV": '"production"' },
  });
  const script = (await built.outputs[0]?.text()) ?? "";
  server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch: (request) =>
      new URL(request.url).pathname === "/copying.js"
        ? new Response(script, { headers: { "content-type": "text/javascript" } })
        : new Response(
            '<!doctype html><title>a</title><div id="root"></div><script type="module" src="/copying.js"></script>',
            { headers: { "content-type": "text/html" } },
          ),
  });
  browser = await launchEngine();
});
afterAll(async () => {
  await browser?.close();
  await server?.stop(true);
});

const call = (page: Page, name: "come" | "next") =>
  page.evaluate((key) => (window as unknown as Record<string, () => void>)[key]?.(), name);
const says = (page: Page, label: string) =>
  page
    .getByRole("button", { name: label })
    .evaluate((button) => button.closest<HTMLElement>(".pg-copy")?.dataset.state);
async function pasted(page: Page) {
  const field = page.getByLabel("Paste here");
  await field.fill("");
  await field.press("ControlOrMeta+v");
  return field.inputValue();
}

test("a copy that waits for its text takes nothing from a newer one, on another button or in its place", async () => {
  for (const newer of ["Second", "Third"]) {
    const page = await browser.newPage();
    await page.goto(server.url.href);
    await page.getByRole("button", { name: "First" }).click();
    if (newer === "Second") await call(page, "next");
    await page.getByRole("button", { name: newer }).click();
    await page.waitForFunction(() => document.querySelector('[data-state="copied"]') !== null);
    const text = newer === "Second" ? "Berry" : "Cherry";
    expect(await pasted(page)).toBe(text);
    await call(page, "come");
    await page.waitForTimeout(200);
    expect(await pasted(page)).toBe(text);
    expect(await says(page, newer)).toBe("copied");
    expect(await page.locator("output").textContent()).toBe("0");
    expect(await page.getByRole("dialog").count()).toBe(0);
    await page.close();
  }
}, 30_000);

test("alone, it copies its text when that comes", async () => {
  const page = await browser.newPage();
  await page.goto(server.url.href);
  await page.getByRole("button", { name: "First" }).click();
  await call(page, "come");
  await page.waitForFunction(() => document.querySelector('[data-state="copied"]') !== null);
  expect(await pasted(page)).toBe("Apple");
  expect(await page.locator("output").textContent()).toBe("1");
  await page.close();
}, 30_000);

test("a button that has gone writes nothing over what was copied elsewhere since", async () => {
  const page = await browser.newPage();
  await page.goto(server.url.href);
  await page.getByRole("button", { name: "First" }).click();
  await call(page, "next");
  // By the reader's own hand, of which the library hears nothing.
  const field = page.getByLabel("Paste here");
  await field.fill("Plum");
  await field.press("ControlOrMeta+a");
  await field.press("ControlOrMeta+c");
  await call(page, "come");
  await page.waitForTimeout(200);
  expect(await pasted(page)).toBe("Plum");
  await page.close();
}, 30_000);

test.if((process.env.PERGOLA_ENGINE ?? "chromium") === "chromium")(
  "a text that no write needs any more is let go",
  async () => {
    const context = await browser.newContext();
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const page = await context.newPage();
    await page.goto(server.url.href);
    const copied = await page.evaluate(async () => {
      const { copyText } = window as unknown as {
        copyText(source: string | (() => string | Promise<string>)): Promise<boolean>;
      };
      // One that never gets its text, one that is written, and one that fails.
      void copyText(
        () => new Promise<string>((resolve) => Object.assign(window, { never: resolve })),
      );
      const isCopied = await copyText(() => ["sesame", 20, 26].join("-"));
      await copyText(() => {
        throw new Error("no");
      });
      return isCopied;
    });
    expect(copied).toBe(true);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("HeapProfiler.enable");
    await cdp.send("HeapProfiler.collectGarbage");
    let heap = "";
    cdp.on("HeapProfiler.addHeapSnapshotChunk", ({ chunk }) => {
      heap += chunk;
    });
    await cdp.send("HeapProfiler.takeHeapSnapshot", {});
    expect(heap).toContain("copyText");
    expect(heap.includes("sesame-20-26")).toBe(false);
    await context.close();
  },
  30_000,
);

test("what is pasted is the newest text, also when the write before it ends last", async () => {
  const context = await browser.newContext();
  // Without a window, Chromium refuses what the tab in front of somebody may do.
  if (browser.browserType().name() === "chromium") {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  }
  const page = await context.newPage();
  await page.goto(server.url.href);
  await page.evaluate(() => {
    const { clipboard } = navigator;
    const write = clipboard.writeText.bind(clipboard);
    let count = 0;
    const slowFirst = async (text: string) => {
      count += 1;
      if (count === 1) await new Promise((resolve) => setTimeout(resolve, 400));
      await write(text);
    };
    Object.defineProperty(clipboard, "writeText", { value: slowFirst });
    Object.assign(window, { wrote: () => count });
  });
  await call(page, "next");
  await page.getByRole("button", { name: "Second" }).click();
  await page.getByRole("button", { name: "Third" }).click();
  await page.waitForFunction(() => document.querySelector('[data-state="copied"]') !== null);
  await page.waitForFunction(() => (window as unknown as { wrote(): number }).wrote() === 3);
  await page.waitForTimeout(100);
  expect(await pasted(page)).toBe("Cherry");
  expect(await says(page, "Third")).toBe("copied");
  await context.close();
}, 30_000);
