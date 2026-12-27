import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { join } from "node:path";
import type { Browser, Page } from "playwright-core";
import type { ToastOptions } from "../../index";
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

const cards = (page: Page) => page.locator(".pg-toast");
const titles = (page: Page) => page.locator(".pg-toast-title").allTextContents();
/** Longer than a toast has to stand still, and than the place of one that has left stays. */
const still = (page: Page) => page.waitForTimeout(450);
const middle = async (page: Page, selector: string) => {
  const box = await page.locator(selector).first().boundingBox();
  if (!box) throw new Error(`${selector} is not drawn`);
  return [box.x + box.width / 2, box.y + box.height / 2] as const;
};
/** Each has a button that says its name. */
const offer = (page: Page, names: string[], more: Partial<ToastOptions> = {}) =>
  page.evaluate(
    ([all, rest]) => {
      const { toast, heard } = window as unknown as Toasting;
      return all.map((name) =>
        toast({
          tone: "warning",
          title: `Moved ${name}`,
          action: { id: "undo", label: "Undo", onSelect: () => void heard.push(name) },
          ...rest,
        }),
      );
    },
    [names, more] as const,
  );
const dismiss = (page: Page, id: string | undefined) =>
  page.evaluate((one) => (window as unknown as Toasting).dismissToast(one ?? ""), id);
const clear = (page: Page) => page.evaluate(() => (window as unknown as Toasting).clearToasts());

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
    const title = toasts.querySelector(".pg-toast-title")?.getBoundingClientRect();
    return {
      covers: !isApart,
      cut: last > window.innerHeight,
      // The first words of the first one, whatever has to be scrolled to.
      titled: title !== undefined && title.top >= own.top && title.bottom <= own.bottom,
    };
  });

describe("toasts and an open dialog", () => {
  test.each([
    [390, 844],
    [390, 600],
    [320, 480],
    [667, 375],
    [1280, 800],
  ])(
    "neither covers nor squeezes a problem at %d by %d",
    async (width, height) => {
      const { page, close } = await open(width, height, width < 768);
      for (const kind of ["short", "long", "buttons"] as const) {
        for (const count of [1, 3]) {
          // The dialog first, and then the toasts first.
          for (const isFirst of [true, false]) {
            await clear(page);
            await show(page, null);
            await still(page);
            if (isFirst) await show(page, kind);
            await add(page, count);
            if (!isFirst) await show(page, kind);
            await painted(page);
            expect([kind, count, isFirst, await look(page)]).toEqual([
              kind,
              count,
              isFirst,
              { covers: false, cut: false, titled: true },
            ]);
            // In a low window the newest alone.
            const last = `Could not save ${count}`;
            expect((await titles(page)).pop()).toBe(last);
            if (height < 600) expect(await titles(page)).toEqual([last]);
          }
        }
      }
      await close();
    },
    30_000,
  );

  test("over one of the library only a problem shows, and the rest comes after it with its time", async () => {
    const { page, close } = await open(1280, 800, false);
    await add(page, 1, { tone: "ok", title: "Saved", duration: 600 });
    await add(page, 1, { tone: "warning", title: "Almost full" });
    await page.waitForTimeout(150);
    await show(page, "short");
    await add(page, 1, { title: "Could not save" });
    await add(page, 1, { tone: "ok", title: "Later" });
    await painted(page);
    expect(await titles(page)).toEqual(["Could not save"]);
    await page.waitForTimeout(700);
    await show(page, null);
    await painted(page);
    expect(await titles(page)).toEqual(
      ["Saved", "Almost full", "Could not save", "Later"].slice(1),
    );
    // What was read out before is not again, and what is new is.
    const spoken = await cards(page).evaluateAll((all) =>
      all.map((card) => [card.getAttribute("role"), card.getAttribute("aria-live")].join()),
    );
    expect(spoken).toEqual(["group,off", "alert,", "status,"]);
    await close();
  });

  test("a quiet one that waited has the time that it had left", async () => {
    const { page, close } = await open(1280, 800, false);
    await add(page, 1, { tone: "ok", title: "Saved", duration: 600 });
    await page.waitForTimeout(150);
    await show(page, "short");
    await page.waitForTimeout(700);
    expect(await cards(page).count()).toBe(0);
    await show(page, null);
    await cards(page).waitFor();
    await cards(page).waitFor({ state: "detached", timeout: 560 });
    await close();
  });

  test.each(["foreign", "native"] as const)(
    "with one that says it is open they are not in the page, and come after it: %s",
    async (kind) => {
      const { page, close } = await open(390, 844);
      await show(page, kind);
      await add(page, 1, { tone: "ok", title: "Removed", duration: 500 });
      await add(page, 1);
      await page.waitForTimeout(700);
      expect(await page.locator(".pg-toasts").evaluate((list) => list.childElementCount)).toBe(0);
      const holds = () =>
        page.evaluate(() => document.activeElement?.closest(".pg-toasts") !== null);
      await page.keyboard.press("F6");
      expect(await holds()).toBe(false);
      if (kind === "foreign") {
        // What waits takes no press from the dialog where it would be, nor once it is taken back.
        await page.touchscreen.tap(...(await middle(page, '[aria-label="Mine"] button')));
        expect(await heard(page)).toBe("mine");
        await clear(page);
        await page.touchscreen.tap(...(await middle(page, '[aria-label="Mine"] button')));
        expect(await heard(page)).toBe("mine");
        await add(page, 1, { tone: "ok", title: "Removed", duration: 500 });
      }
      await show(page, null);
      await cards(page).first().waitFor();
      expect((await titles(page))[0]).toBe("Removed");
      await cards(page).filter({ hasText: "Removed" }).waitFor({ state: "detached" });
      await close();
    },
  );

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
    expect(await cards(page).count()).toBe(0);
    await page.keyboard.press("Escape");
    await cards(page).waitFor();
    await close();
  });
});

test.each(["reduce", "no-preference"] as const)(
  "a quiet one leaves in its time on a phone, with motion: %s",
  async (reducedMotion) => {
    const { page, close } = await open(390, 844);
    await page.emulateMedia({ reducedMotion });
    await add(page, 1, { tone: "ok", title: "Saved", detail: undefined, duration: 320 });
    await cards(page).waitFor();
    await cards(page).waitFor({ state: "detached", timeout: 900 });
    await close();
  },
);

test("F6 goes to a toast and back to where the reader was, also after a dialog in between", async () => {
  const { page, close } = await open(1280, 800, false);
  const has = () =>
    page.evaluate(() => {
      const { activeElement } = document;
      return activeElement?.closest(".pg-toast") ? "toast" : activeElement?.id;
    });
  await add(page, 1, { tone: "warning" });
  await page.locator("#under").focus();
  await page.keyboard.press("F6");
  expect(await has()).toBe("toast");
  await show(page, "short");
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "detached" });
  await cards(page).waitFor();
  expect(await has()).toBe("under");
  await page.keyboard.press("F6");
  expect(await has()).toBe("toast");
  await page.keyboard.press("F6");
  expect(await has()).toBe("under");
  // A quiet one that had the focus as the dialog opened is not held for good.
  await add(page, 1, { tone: "ok", title: "Saved", duration: 300 });
  await page.keyboard.press("F6");
  await show(page, "short");
  await page.getByRole("dialog").waitFor();
  await show(page, null);
  await cards(page).filter({ hasText: "Saved" }).waitFor();
  await cards(page).filter({ hasText: "Saved" }).waitFor({ state: "detached", timeout: 2000 });
  await close();
});

describe("a press on a toast", () => {
  test("twice on Dismiss presses nothing under it, and later that takes a tap again", async () => {
    const { page, close } = await open(390, 844);
    await add(page, 1);
    await still(page);
    const at = await middle(page, ".pg-toast-close");
    await page.touchscreen.tap(...at);
    await cards(page).waitFor({ state: "detached" });
    await page.touchscreen.tap(...at);
    expect(await heard(page)).toBe("");
    // Beside where it was, nothing waits.
    await page.touchscreen.tap(200, 700);
    expect(await heard(page)).toBe("page");
    await page.waitForTimeout(900);
    await page.touchscreen.tap(...at);
    expect(await heard(page)).toBe("page");
    await close();
  });

  test("twice on the first of two closes one", async () => {
    const { page, close } = await open(390, 844);
    await add(page, 2);
    await still(page);
    const at = await middle(page, ".pg-toast-close");
    const second = await cards(page).last().boundingBox();
    await page.touchscreen.tap(...at);
    await cards(page).nth(1).waitFor({ state: "detached" });
    // The other one has not moved up yet.
    expect(await cards(page).boundingBox()).toEqual(second);
    await page.touchscreen.tap(...at);
    expect(await cards(page).count()).toBe(1);
    await page.waitForFunction(
      (top) => (document.querySelector(".pg-toast")?.getBoundingClientRect().top ?? top) < top,
      second?.y ?? 0,
    );
    // Nor does it take a press the moment it has.
    await page.touchscreen.tap(...at);
    expect(await cards(page).count()).toBe(1);
    await page.waitForTimeout(900);
    await page.touchscreen.tap(...at);
    await cards(page).waitFor({ state: "detached" });
    expect(await heard(page)).toBe("");
    await close();
  });

  test("that has just left neither closes the dialog nor presses the page", async () => {
    const { page, close } = await open(390, 844);
    await show(page, "short");
    await add(page, 1);
    await painted(page);
    const at = await middle(page, ".pg-toast-title");
    await clear(page);
    await page.touchscreen.tap(...at);
    expect(await heard(page)).toBe("");
    expect(await page.getByRole("dialog").count()).toBe(1);
    await page.waitForTimeout(900);
    await page.touchscreen.tap(...at);
    expect(await heard(page)).toBe("close");
    await close();
  });

  test("with a mouse counts once the toast has stood still, and with a key at once", async () => {
    const { page, close } = await open(1280, 800, false);
    await offer(page, ["early"]);
    await painted(page);
    await page.mouse.click(...(await middle(page, ".pg-toast-action")));
    expect(await heard(page)).toBe("");
    await page.waitForTimeout(900);
    await page.mouse.click(...(await middle(page, ".pg-toast-action")));
    expect(await heard(page)).toBe("early");
    await offer(page, ["key"]);
    await page.getByRole("button", { name: "Undo" }).press("Enter");
    expect(await heard(page)).toBe("key");
    await offer(page, ["script"]);
    await page
      .getByRole("button", { name: "Undo" })
      .evaluate((one) => (one as HTMLElement).click());
    expect(await heard(page)).toBe("script");
    // One that lets go of the button elsewhere holds nothing up.
    await offer(page, ["left"]);
    await painted(page);
    await page.mouse.move(...(await middle(page, ".pg-toast-action")));
    await page.mouse.down();
    await page.mouse.move(200, 200);
    await page.mouse.up();
    await offer(page, ["next"]);
    await cards(page).filter({ hasText: "Moved next" }).waitFor({ timeout: 2000 });
    await close();
  });

  /** The app takes the toast back, or puts another in its place, as soon as the finger is down. */
  test.each(["the next toast", "its replacement", "the page"])(
    "whose toast goes under the finger does not press %s",
    async (what) => {
      const { page, close } = await open(390, 844);
      const [first] = await offer(page, ["first"], { about: "item" });
      if (what === "the next toast") await offer(page, ["second"]);
      await still(page);
      await page.evaluate(
        ([id, isReplaced]) => {
          const { toast, dismissToast, heard } = window as unknown as Toasting;
          const go = () => {
            if (!isReplaced) return dismissToast(id ?? "");
            toast({
              title: "Moved again",
              tone: "warning",
              about: "item",
              action: { id: "undo", label: "Undo", onSelect: () => void heard.push("new") },
            });
          };
          window.addEventListener("touchstart", go, { once: true, capture: true });
        },
        [first, what === "its replacement"] as const,
      );
      const at = await middle(page, ".pg-toast-action");
      await page.touchscreen.tap(...at);
      await painted(page);
      expect(await heard(page)).toBe("");
      await page.waitForFunction(() => document.querySelector(".pg-toast-place") === null);
      expect(await titles(page)).toEqual(
        what === "the page" ? [] : [what === "the next toast" ? "Moved second" : "Moved again"],
      );
      await close();
    },
  );

  test("whose toasts came the moment before counts for nothing", async () => {
    const { page, close } = await open(390, 844);
    // Behind a dialog that a tap beside it closes, there where they will be.
    await show(page, "short");
    await offer(page, ["one", "two", "three"]);
    await still(page);
    await page.touchscreen.tap(78, 119);
    await painted(page);
    expect(await titles(page)).toHaveLength(3);
    await page.touchscreen.tap(78, 119);
    await painted(page);
    expect(await heard(page)).toBe("close");
    expect(await titles(page)).toHaveLength(3);
    await clear(page);
    await page.waitForTimeout(900);
    // One that comes between a finger's touch of the page and its lifting.
    await page.evaluate(() => {
      const { toast, heard } = window as unknown as Toasting;
      const action = { id: "undo", label: "Undo", onSelect: () => void heard.push("new") };
      const come = () => void toast({ tone: "warning", title: "Moved new", action });
      window.addEventListener("touchstart", come, { once: true, capture: true });
    });
    await page.touchscreen.tap(78, 119);
    await painted(page);
    expect(await heard(page)).not.toContain("new");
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
  const onChromium = test.if((process.env.PERGOLA_ENGINE ?? "chromium") === "chromium");

  onChromium("held keeps everything where it is, however long", async () => {
    const { page, close } = await open(390, 844);
    const [first] = await offer(page, ["first"]);
    await offer(page, ["second"], { tone: "ok", duration: 500 });
    await still(page);
    const before = await cards(page).evaluateAll((all) => all.map((card) => card.textContent));
    // On the words of the second, under which its button would come as the first one goes.
    const at = await middle(page, ".pg-toast:last-child .pg-toast-title");
    const held = await finger(page, ...at);
    await dismiss(page, first);
    await offer(page, ["third"]);
    await page.waitForTimeout(700);
    expect(await cards(page).evaluateAll((all) => all.map((card) => card.textContent))).toEqual(
      before,
    );
    await held.lift();
    await painted(page);
    expect(await heard(page)).toBe("");
    await page.waitForFunction(
      () => document.querySelector(".pg-toast-title")?.textContent !== "Moved first",
    );
    // With the last one gone, the page does not get the press either.
    await clear(page);
    await page.waitForTimeout(900);
    const [last] = await offer(page, ["last"]);
    await still(page);
    const again = await finger(page, ...(await middle(page, ".pg-toast-action")));
    await dismiss(page, last);
    await page.waitForTimeout(700);
    await again.lift();
    await painted(page);
    expect(await heard(page)).toBe("");
    await page.waitForTimeout(900);
    await page.touchscreen.tap(78, 119);
    expect(await heard(page)).toBe("page");
    await close();
  });

  onChromium("held long presses what it is on, and one that is called off does not", async () => {
    const { page, close } = await open(390, 844);
    await offer(page, ["one"]);
    await still(page);
    const at = await middle(page, ".pg-toast-action");
    const off = await finger(page, ...at);
    await off.cancel();
    await painted(page);
    expect(await heard(page)).toBe("");
    const held = await finger(page, ...at);
    await page.waitForTimeout(300);
    await held.lift();
    await painted(page);
    expect(await heard(page)).toBe("one");
    await close();
  });

  onChromium("takes nothing from another finger, a pen or a mouse elsewhere", async () => {
    const { page, close } = await open(390, 844);
    await offer(page, ["one"]);
    await still(page);
    await page.evaluate(() => {
      const { heard } = window as unknown as Toasting;
      for (const type of ["touchstart", "touchend", "mousedown", "mouseup"]) {
        document.querySelector("#under")?.addEventListener(type, () => heard.push(type));
      }
    });
    const held = await finger(page, ...(await middle(page, ".pg-toast-action")));
    await page.mouse.click(200, 700);
    expect(await heard(page)).toBe("mousedown,mouseup,page");
    await held.lift();
    await painted(page);
    expect(await heard(page)).toBe("one");
    await close();
  });
});
