import { describe, expect, test } from "bun:test";
import { PARTS } from "../../contract/parts";
import type { GalleryPage } from "../../gallery/types";
import { galleryPages } from "./harness";

/** What a finger hits. A phone's page has a coarse pointer, and so does a wide one with touch. */

const open = galleryPages();

test("a tap on each edge of a small button presses that one, in a row and between rows", async () => {
  const { page } = await open({ part: "IconButton", width: 390 });
  await page.evaluate(() => {
    const pressed: string[] = [];
    Object.assign(window, { pressed });
    document.addEventListener(
      "click",
      (event) => {
        const button = (event.target as Element).closest("button");
        pressed.push(button?.getAttribute("aria-label") ?? "nothing");
        event.stopPropagation();
      },
      true,
    );
  });
  const buttons = page.locator('[data-state="Small ones, close together"] button');
  await buttons.first().scrollIntoViewIfNeeded();
  const names = ["First", "Second", "Third", "Fourth", "Fifth", "Sixth"];
  const boxes = await Promise.all(names.map((_, index) => buttons.nth(index).boundingBox()));
  const wanted: string[] = [];
  for (const [index, box] of boxes.entries()) {
    if (!box) throw new Error(`${names[index]} is not drawn`);
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    // Drawn small still.
    expect([box.width, box.height]).toEqual([28, 28]);
    for (const [left, top] of [
      [box.x + 1, y],
      [box.x + box.width - 1, y],
      [x, box.y + 1],
      [x, box.y + box.height - 1],
      // And 7px outside of it, where nothing is drawn.
      [box.x - 7, y],
      [box.x + box.width + 7, y],
      [x, box.y - 7],
      [x, box.y + box.height + 7],
    ] as const) {
      await page.touchscreen.tap(left, top);
      wanted.push(names[index] ?? "");
    }
  }
  expect(await page.evaluate(() => (window as unknown as { pressed: string[] }).pressed)).toEqual(
    wanted,
  );
});

test.each([
  ["IconButton", ".pg-icon-button", 28],
  ["CopyButton", ".pg-copy:has(> .pg-icon-button)", 28],
])("%s keeps its width in a line that is too narrow", async (part, selector, least) => {
  const { page } = await open({ part, width: 390 });
  const widths = await page.evaluate((one) => {
    const button = document.querySelector<HTMLElement>(one);
    const line = document.createElement("div");
    line.style.cssText = "display: flex; width: 120px";
    const words = document.createElement("span");
    words.textContent = "correct-horse-battery-staple-and-more";
    if (!button) return null;
    document.body.append(line);
    line.append(words, button);
    const inner = button.matches("button") ? button : button.querySelector("button");
    return [button, inner].map((each) => each?.getBoundingClientRect().width ?? 0);
  }, selector);
  expect(Math.min(...(widths ?? [0]))).toBeGreaterThanOrEqual(least);
});

describe("on the narrowest phone", () => {
  test("the page's name fits between the way back and a status", async () => {
    const { page } = await open({
      part: "AppShell",
      state: "A way back beside a status",
      width: 320,
    });
    const [name, wanted, back] = await page.evaluate(() => {
      const title = document.querySelector<HTMLElement>(".pg-strip-title");
      const button = document.querySelector(".pg-strip-back .pg-icon-button");
      const { left = 0 } = button?.getBoundingClientRect() ?? {};
      return [title?.clientWidth, title?.scrollWidth, left];
    });
    expect(name).toBe(wanted as number);
    // What a finger hits begins 6px before the button, and is still on the page.
    expect(back).toBeGreaterThanOrEqual(6);
  });

  test("a status that is too long gives way before the page's name does", async () => {
    const { page } = await open({
      part: "AppShell",
      state: "A way back beside a status",
      width: 320,
    });
    const widths = await page.evaluate(() => {
      const label = document.querySelector(".pg-strip-phone-status .pg-status-text");
      if (label) label.textContent = "Connected to the phone in the kitchen, 3 minutes behind";
      const title = document.querySelector<HTMLElement>(".pg-strip-title");
      const end = document.querySelector(".pg-strip-end")?.getBoundingClientRect();
      return {
        title: title?.clientWidth ?? 0,
        end: end?.right ?? 999,
        all: document.documentElement.scrollWidth,
      };
    });
    expect(widths.title).toBeGreaterThan(100);
    expect(widths.end).toBeLessThanOrEqual(320);
    expect(widths.all).toBe(320);
  });

  test("a button with words on a line of its own stays clear of its row's edges", async () => {
    const { page } = await open({ part: "ListRow", width: 320 });
    const free = await page.getByRole("button", { name: "Remove it" }).evaluate((button) => {
      const own = button.getBoundingClientRect();
      const row = button.closest(".pg-row")?.getBoundingClientRect();
      const text = button
        .closest(".pg-row")
        ?.querySelector(".pg-row-body")
        ?.getBoundingClientRect();
      return { below: (row?.bottom ?? 0) - own.bottom, above: own.top - (text?.bottom ?? 0) };
    });
    expect(free.below).toBeGreaterThanOrEqual(4);
    expect(free.above).toBeGreaterThanOrEqual(3);
  });
});

/**
 * Looks at everything on the page that is pressed. Its drawn edges have to be its own, and the room that it
 * takes beyond them may not lie over that of another.
 */
function conflicts(): string[] {
  const PRESSED = "a[href], button, input:not([type=hidden]), select, textarea, summary";
  const nameOf = (one: Element) =>
    `${one.className} "${(one.getAttribute("aria-label") ?? one.textContent ?? "").trim().slice(0, 24)}"`;
  const found = new Set<string>();
  const all = [...document.querySelectorAll<HTMLElement>(PRESSED)].filter((one) => {
    const { width, height } = one.getBoundingClientRect();
    return width > 1 && height > 1 && !one.closest("[inert]");
  });
  for (const one of all) {
    one.scrollIntoView({ block: "center", inline: "nearest" });
    const { left, top, right, bottom } = one.getBoundingClientRect();
    const [x, y] = [(left + right) / 2, (top + bottom) / 2];
    const at = (across: number, down: number) => {
      const hit = document.elementFromPoint(across, down);
      const label = hit?.closest("label");
      return label?.control === one || (hit && one.contains(hit)) ? one : hit?.closest(PRESSED);
    };
    // Under a dialog or a bar that stays.
    if (at(x, y) !== one) continue;
    for (const [side, across, down] of [
      ["start", left + 1.5, y],
      ["end", right - 1.5, y],
      ["top", x, top + 1.5],
      ["bottom", x, bottom - 1.5],
    ] as const) {
      const other = at(across, down);
      if (other && other !== one) found.add(`${side} of ${nameOf(one)} presses ${nameOf(other)}`);
    }
  }
  const px = (length: string) => Number.parseFloat(length) || 0;
  const rooms = all.flatMap((one) => {
    const drawn = one.getBoundingClientRect();
    const room = { left: drawn.left, top: drawn.top, right: drawn.right, bottom: drawn.bottom };
    const own = getComputedStyle(one);
    for (const part of ["::before", "::after"]) {
      const style = getComputedStyle(one, part);
      if (["none", "normal"].includes(style.content) || style.position !== "absolute") continue;
      // One that covers a whole row or card is under what else is pressed there.
      if (own.position === "static" || one.matches(".pg-cover")) return [];
      room.left = Math.min(room.left, drawn.left + px(own.borderLeftWidth) + px(style.left));
      room.top = Math.min(room.top, drawn.top + px(own.borderTopWidth) + px(style.top));
      room.right = Math.max(room.right, drawn.right - px(own.borderRightWidth) - px(style.right));
      room.bottom = Math.max(
        room.bottom,
        drawn.bottom - px(own.borderBottomWidth) - px(style.bottom),
      );
    }
    return [{ one, drawn, room }];
  });
  const shared = (a: (typeof rooms)[number]["room"], b: (typeof rooms)[number]["room"]) =>
    Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.6 &&
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.6;
  for (const [index, a] of rooms.entries()) {
    for (const b of rooms.slice(index + 1)) {
      if (a.one.contains(b.one) || b.one.contains(a.one) || shared(a.drawn, b.drawn)) continue;
      if (shared(a.room, b.room)) found.add(`${nameOf(a.one)} and ${nameOf(b.one)} share room`);
    }
  }
  return [...found];
}

describe("no two targets share any room", () => {
  test.each([...PARTS.map(({ slug }) => slug), "Example"])("%s", async (slug) => {
    const { default: gallery } = (await import(`../../gallery/parts/${slug}.tsx`)) as {
      default: GalleryPage;
    };
    const solos = gallery.states.filter(({ solo }) => solo).map(({ name }) => name);
    const states = gallery.states.some(({ solo }) => !solo) ? [undefined, ...solos] : solos;
    const found: Record<string, string[]> = {};
    for (const state of states) {
      for (const width of [390, 1024]) {
        const { page } = await open({
          part: slug,
          width,
          touch: true,
          ...(state ? { state } : {}),
        });
        await page.evaluate(() => document.fonts.ready);
        const all = await page.evaluate(conflicts);
        if (all.length > 0) found[`${state ?? "all"} at ${width}px`] = all;
        await page.close();
      }
    }
    expect(found).toEqual({});
  });
});
