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
