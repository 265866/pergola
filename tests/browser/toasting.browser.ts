import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { join } from "node:path";
import type { Browser, Page } from "playwright-core";
import type { Toasting } from "../fixtures/toasting";
import { launchEngine } from "./harness";

/** Toasts while a dialog or the phone's menu is open, and taps that were meant for a toast. */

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

async function open(width: number, height: number, touch = true, path = "/") {
  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch: touch,
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  await page.goto(new URL(path, server.url).href);
  await page.locator("#under, .pg-shell").waitFor();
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

/** With no toast to go to, F6 is the browser's own key, and in Firefox that leaves the page. */
const isInToasts = (page: Page) =>
  page.evaluate(() => document.activeElement?.closest(".pg-toasts") !== null);
const seen = (page: Page) => page.locator(".pg-toast").first().isVisible();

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
  ])("neither covers nor squeezes a problem at %d by %d", async (width, height) => {
    const { page, close } = await open(width, height, width < 768);
    const kinds: Kind[] = ["short", "long", "buttons"];
    for (const kind of width < 1024 ? [...kinds, "foreign" as const] : kinds) {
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
          // One that is not the library's makes no room, and has some beside it only in a wide window.
          const hasRoom = kind !== "foreign";
          expect([kind, count, isFirst, await look(page)]).toEqual([
            kind,
            count,
            isFirst,
            // One that waits is laid out where it would be.
            { covers: !hasRoom, cut: false, shown: hasRoom },
          ]);
        }
      }
    }
    await close();
  });

  test("while one is where they are they wait, and their time does too", async () => {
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
    expect(await seen(page)).toBe(false);
    await show(page, null);
    await painted(page);
    expect(await seen(page)).toBe(true);
    expect(await page.locator(".pg-toasts").boundingBox()).toEqual(before);
    await close();
  });

  test("over one of the library only a problem shows, and the rest comes after it with its time", async () => {
    const { page, close } = await open(1280, 800, false);
    await add(page, 1, { tone: "ok", title: "Saved", duration: 600 });
    await page.waitForTimeout(150);
    await show(page, "short");
    await add(page, 1, { title: "Could not save" });
    await painted(page);
    expect(await page.locator(".pg-toast-title").allTextContents()).toEqual(["Could not save"]);
    await page.waitForTimeout(700);
    await show(page, null);
    await page.locator(".pg-toast", { hasText: "Saved" }).waitFor();
    // Not from the start again.
    await page
      .locator(".pg-toast", { hasText: "Saved" })
      .waitFor({ state: "detached", timeout: 560 });
    await close();
  });

  test("one that is hidden is none, and one that is moved is noticed", async () => {
    const { page, close } = await open(390, 844);
    await show(page, "hidden");
    await add(page, 1);
    await painted(page);
    expect(await seen(page)).toBe(true);
    const set = (name: string, value: string) =>
      page
        .locator("#mine")
        .evaluate((one, [what, to]) => (one as HTMLElement).style.setProperty(what, to), [
          name,
          value,
        ] as const);
    await set("visibility", "visible");
    await painted(page);
    expect(await seen(page)).toBe(false);
    await show(page, "small");
    await painted(page);
    expect(await seen(page)).toBe(true);
    await set("top", "20px");
    await painted(page);
    expect(await seen(page)).toBe(false);
    await set("top", "450px");
    await painted(page);
    expect(await seen(page)).toBe(true);
    // Moved by what it is in, which says nothing of it.
    await page.addStyleTag({
      content: "#root { transform: translateY(0) } body.up #mine { margin-top: -430px }",
    });
    await page.evaluate(() => document.body.classList.add("up"));
    await painted(page);
    expect(await seen(page)).toBe(false);
    await close();
  });

  test("under the browser's own modal one they wait, also beside it, and can be used after it", async () => {
    const { page, close } = await open(1280, 800, false);
    await show(page, "native");
    await add(page, 1, { tone: "ok", title: "Removed", duration: 400 });
    await page.waitForTimeout(700);
    expect(await page.locator(".pg-toast").count()).toBe(1);
    expect(await seen(page)).toBe(false);
    await page.keyboard.press("F6");
    expect(await isInToasts(page)).toBe(false);
    await page.locator("dialog").evaluate((dialog) => (dialog as HTMLDialogElement).close());
    await page.locator(".pg-toast").waitFor({ state: "visible" });
    await page.locator(".pg-toast").waitFor({ state: "detached" });
    await close();
  });

  test("the phone's menu keeps all of its links", async () => {
    const { page, close } = await open(390, 844, true, "/?shell");
    await page.getByRole("button", { name: "Open menu" }).tap();
    const drawer = page.getByRole("dialog", { name: "Lookout" });
    await drawer.waitFor();
    await add(page, 1);
    await painted(page);
    const hit = await drawer.getByRole("link").evaluateAll((links) =>
      links.map((link) => {
        const { left, top, width, height } = link.getBoundingClientRect();
        return link.contains(document.elementFromPoint(left + width / 2, top + height / 2));
      }),
    );
    expect(hit.length).toBeGreaterThan(8);
    expect(hit.every(Boolean)).toBe(true);
    await page.keyboard.press("F6");
    expect(await isInToasts(page)).toBe(false);
    await page.keyboard.press("Escape");
    await page.locator(".pg-toast").waitFor({ state: "visible" });
    await close();
  });
});

test("in a low window the newest is in view, and time runs only for one that is", async () => {
  const { page, close } = await open(667, 200);
  await add(page, 1, { tone: "ok", title: "First", duration: 500 });
  await add(page, 2, { tone: "warning" });
  await add(page, 1, { tone: "ok", title: "Last", duration: 900 });
  await painted(page);
  const inView = (title: string) =>
    page.locator(".pg-toast", { hasText: title }).evaluate((card) => {
      const [own, list] = [card, card.parentElement as Element].map((one) =>
        one.getBoundingClientRect(),
      ) as [DOMRect, DOMRect];
      return own.top >= list.top - 1 && own.bottom <= list.bottom + 1;
    });
  expect(await inView("Last")).toBe(true);
  await page.locator(".pg-toast", { hasText: "Last" }).waitFor({ state: "detached" });
  await close();
});

test("one out of view in a low window keeps its time until it is scrolled to", async () => {
  const { page, close } = await open(667, 200);
  await add(page, 1, { tone: "ok", title: "First", duration: 400 });
  await add(page, 2, { tone: "warning" });
  const first = page.locator(".pg-toast", { hasText: "First" });
  await page.waitForTimeout(800);
  expect(await first.count()).toBe(1);
  await page.locator(".pg-toasts").evaluate((list) => {
    list.scrollTop = 0;
  });
  await first.waitFor({ state: "detached" });
  await close();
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
    await add(page, 1);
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

  /** A finger, as the browser hears of one. Only Chromium lets a test hold one down. */
  const finger = async (page: Page, x: number, y: number) => {
    const cdp = await page.context().newCDPSession(page);
    const send = (type: "touchStart" | "touchEnd" | "touchCancel") =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchStart" ? [{ x, y }] : [],
      });
    await send("touchStart");
    return { lift: () => send("touchEnd"), cancel: () => send("touchCancel") };
  };
  /** Each has a button that says its name. */
  const offer = (page: Page, names: string[], about?: string) =>
    page.evaluate(
      ([all, what]) => {
        const { toast, heard } = window as unknown as Toasting;
        return all.map((name) =>
          toast({
            tone: "warning",
            title: "Moved",
            about: what,
            action: { id: "undo", label: "Undo", onSelect: () => void heard.push(name) },
          }),
        );
      },
      [names, about] as const,
    );
  const dismiss = (page: Page, id: string | undefined) =>
    page.evaluate((one) => (window as unknown as Toasting).dismissToast(one ?? ""), id);
  const onChromium = test.if((process.env.PERGOLA_ENGINE ?? "chromium") === "chromium");

  onChromium("held while its toast goes presses neither the next toast nor the page", async () => {
    const { page, close } = await open(390, 844);
    const [first, second] = await offer(page, ["first", "second"]);
    await painted(page);
    const at = await middle(page, ".pg-toast-action");
    const held = await finger(page, ...at);
    await dismiss(page, first);
    await painted(page);
    await held.lift();
    await painted(page);
    expect(await heard(page)).toBe("");
    expect(await page.locator(".pg-toast").count()).toBe(1);

    // With no toast left, and for longer than a double tap takes.
    await page.waitForTimeout(600);
    const again = await finger(page, ...at);
    await dismiss(page, second);
    await page.waitForTimeout(700);
    await again.lift();
    await painted(page);
    expect(await heard(page)).toBe("");
    // The next press is a new one.
    await page.waitForTimeout(600);
    await page.touchscreen.tap(...at);
    expect(await heard(page)).toBe("page");
    await close();
  });

  onChromium("held while its toast is replaced does not press the new one", async () => {
    const { page, close } = await open(390, 844);
    await offer(page, ["old"], "item");
    await painted(page);
    const at = await middle(page, ".pg-toast-action");
    const held = await finger(page, ...at);
    await offer(page, ["new"], "item");
    await painted(page);
    await held.lift();
    await painted(page);
    expect(await heard(page)).toBe("");
    // One that stays takes its press, also a long one, and a press that is called off is none.
    await page.waitForTimeout(600);
    const off = await finger(page, ...at);
    await off.cancel();
    await painted(page);
    expect(await heard(page)).toBe("");
    await page.touchscreen.tap(...at);
    expect(await heard(page)).toBe("new");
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
