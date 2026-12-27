import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { join } from "node:path";
import type { Browser, Page } from "playwright-core";
import type { Toasting } from "../fixtures/toasting";
import { launchEngine } from "./harness";

/** Toasts over an open dialog, and taps that were meant for a toast. */

let browser: Browser;
let server: Bun.Server<undefined>;
beforeAll(async () => {
  const root = join(import.meta.dir, "../..");
  const [script, styles] = await Promise.all([
    Bun.build({
      entrypoints: [join(root, "tests/fixtures/toasting.tsx")],
      target: "browser",
      define: { "process.env.NODE_ENV": '"production"' },
    }),
    Bun.build({ entrypoints: [join(root, "styles.css")] }),
  ]);
  const files: Record<string, [string, string]> = {
    "/app.js": ["text/javascript", (await script.outputs[0]?.text()) ?? ""],
    "/app.css": ["text/css", (await styles.outputs[0]?.text()) ?? ""],
  };
  const page =
    '<!doctype html><meta name="viewport" content="width=device-width"><title>a</title><link rel="stylesheet" href="/app.css"><div id="root"></div><script type="module" src="/app.js"></script>';
  server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      const [type, text] = files[new URL(request.url).pathname] ?? ["text/html", page];
      return new Response(text, { headers: { "content-type": type } });
    },
  });
  browser = await launchEngine();
});
afterAll(async () => {
  await browser?.close();
  await server?.stop(true);
});

type Kind = Parameters<Toasting["show"]>[0];

async function open(width: number, height: number, touch = true) {
  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch: touch,
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  await page.goto(server.url.href);
  await page.locator("#under").waitFor();
  return { page, close: () => context.close() };
}
const show = (page: Page, kind: Kind) =>
  page.evaluate((one) => (window as unknown as Toasting).show(one), kind);
const add = (page: Page, count: number, more: object = {}) =>
  page.evaluate(
    ([all, rest]) => {
      for (let index = 1; index <= all; index += 1)
        (window as unknown as Toasting).toast({
          tone: "danger",
          title: `Could not save ${index}`,
          detail: "The server did not answer, and the change is kept until it does.",
          ...rest,
        });
    },
    [count, more] as const,
  );
const heard = (page: Page) =>
  page.evaluate(() => (window as unknown as Toasting).heard.splice(0).join());
const painted = (page: Page) =>
  page.evaluate(async () => {
    for (let frame = 0; frame < 4; frame += 1)
      await new Promise((resolve) => requestAnimationFrame(resolve));
  });

/** Whether the toasts lie over the dialog, and whether its last button is still in the window. */
const look = (page: Page) =>
  page.evaluate(() => {
    const toasts = document.querySelector<HTMLElement>(".pg-toasts");
    const dialog = document.querySelector('[role="dialog"]')?.getBoundingClientRect();
    const own = toasts?.getBoundingClientRect();
    if (!toasts || !dialog || !own) return null;
    const buttons = [...document.querySelectorAll('[role="dialog"] button')];
    const last = Math.max(...buttons.map((one) => one.getBoundingClientRect().bottom));
    const isApart =
      own.bottom <= dialog.top ||
      own.top >= dialog.bottom ||
      own.left >= dialog.right ||
      own.right <= dialog.left;
    return {
      covers: !isApart,
      cut: last > window.innerHeight,
      shown: getComputedStyle(toasts).visibility === "visible" && own.height >= 48,
    };
  });

describe("toasts and an open dialog", () => {
  test.each([
    [390, 844],
    [390, 600],
    [320, 480],
    [667, 375],
    [1280, 800],
  ])("neither covers nor squeezes the other at %d by %d", async (width, height) => {
    const { page, close } = await open(width, height, width < 768);
    for (const kind of ["short", "long", "buttons", "foreign"] as const) {
      for (const count of [1, 3]) {
        // The dialog first, and then the toasts first.
        for (const isFirst of [true, false]) {
          await page.evaluate(() => (window as unknown as Toasting).clearToasts());
          await show(page, null);
          await painted(page);
          if (isFirst) await show(page, kind);
          await add(page, count);
          if (!isFirst) await show(page, kind);
          await painted(page);
          // On its side, a phone has no room beside a dialog that is not the library's.
          const hasRoom = !(kind === "foreign" && height < 400);
          expect([kind, count, isFirst, await look(page)]).toEqual([
            kind,
            count,
            isFirst,
            { covers: false, cut: false, shown: hasRoom },
          ]);
        }
      }
    }
    await close();
  });

  test("without any room they wait, and their time does too", async () => {
    const { page, close } = await open(667, 375);
    await show(page, "foreign");
    await add(page, 1, { tone: "ok", duration: 300 });
    await page.waitForTimeout(700);
    const toast = page.locator(".pg-toast");
    expect(await toast.count()).toBe(1);
    expect(await toast.isVisible()).toBe(false);
    await show(page, null);
    await toast.waitFor({ state: "visible" });
    await toast.waitFor({ state: "detached" });
    await close();
  });

  test("a dialog that closes gives them their usual place back", async () => {
    const { page, close } = await open(390, 844);
    await add(page, 2);
    await painted(page);
    const before = await page.locator(".pg-toasts").boundingBox();
    await show(page, "foreign");
    await painted(page);
    expect((await page.locator(".pg-toasts").boundingBox())?.y).toBeGreaterThan(360);
    await show(page, null);
    await painted(page);
    expect(await page.locator(".pg-toasts").boundingBox()).toEqual(before);
    await close();
  });
});

describe("a tap on a toast", () => {
  const middle = async (page: Page, selector: string) => {
    const box = await page.locator(selector).first().boundingBox();
    if (!box) throw new Error(`${selector} is not drawn`);
    return [box.x + box.width / 2, box.y + box.height / 2] as const;
  };

  test("twice on Dismiss presses nothing under it, and later that takes a tap again", async () => {
    const { page, close } = await open(390, 844);
    await add(page, 1);
    await painted(page);
    const at = await middle(page, ".pg-toast-close");
    await page.touchscreen.tap(...at);
    await page.locator(".pg-toast").waitFor({ state: "detached" });
    await page.touchscreen.tap(...at);
    expect(await heard(page)).toBe("");
    // Beside where it was, nothing waits.
    await page.touchscreen.tap(200, 700);
    expect(await heard(page)).toBe("page");
    await page.waitForTimeout(600);
    await page.touchscreen.tap(...at);
    expect(await heard(page)).toBe("page");
    await close();
  });

  test("twice on the first of two closes one", async () => {
    const { page, close } = await open(390, 844);
    await add(page, 2);
    await painted(page);
    const at = await middle(page, ".pg-toast-close");
    await page.touchscreen.tap(...at);
    await painted(page);
    await page.touchscreen.tap(...at);
    expect(await page.locator(".pg-toast").count()).toBe(1);
    await page.waitForTimeout(600);
    await page.touchscreen.tap(...at);
    await page.locator(".pg-toast").waitFor({ state: "detached" });
    expect(await heard(page)).toBe("");
    await close();
  });

  test("that has just left by itself neither closes the dialog nor presses the page", async () => {
    const { page, close } = await open(390, 844);
    await show(page, "short");
    await add(page, 1, { tone: "ok" });
    await painted(page);
    const at = await middle(page, ".pg-toast-title");
    await page.evaluate(() => (window as unknown as Toasting).clearToasts());
    await page.touchscreen.tap(...at);
    expect(await heard(page)).toBe("");
    expect(await page.getByRole("dialog").count()).toBe(1);
    await page.waitForTimeout(600);
    await page.touchscreen.tap(...at);
    expect(await heard(page)).toBe("close");
    await close();
  });

  test("a mouse and a key press what they are on at once", async () => {
    const { page, close } = await open(1280, 800, false);
    await add(page, 1);
    await painted(page);
    const at = await middle(page, ".pg-toast-close");
    await page.mouse.click(...at);
    await page.locator(".pg-toast").waitFor({ state: "detached" });
    await page.mouse.click(...at);
    expect(await heard(page)).toBe("page");
    await page.locator("#under").press("Enter");
    expect(await heard(page)).toBe("page");
    await close();
  });
});
