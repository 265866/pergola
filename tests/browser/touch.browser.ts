import { describe, expect, test } from "bun:test";
import type { Page } from "playwright-core";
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

test("a button that reads as text answers to 44px, in a line, in a table and by itself", async () => {
  const { page } = await open({ part: "Button", width: 390 });
  const missed = await page.evaluate(() => {
    const link = document.querySelector<HTMLElement>('.pg-button[data-variant="link"]');
    if (!link) return ["there is none"];
    const places = {
      text: '<p style="margin:60px 0">Some words <i></i> and more.</p>',
      alone: '<div style="margin:60px 0"><i></i></div>',
      table:
        '<div class="pg-table-row" style="margin:60px 0;min-height:44px"><div class="pg-table-cell"><i></i></div></div>',
    };
    const out: string[] = [];
    for (const [name, html] of Object.entries(places)) {
      const box = document.createElement("div");
      box.innerHTML = html;
      document.body.append(box);
      const own = link.cloneNode(true) as HTMLElement;
      box.querySelector("i")?.replaceWith(own);
      own.scrollIntoView({ block: "center" });
      const { left, width, top, height } = own.getBoundingClientRect();
      for (const away of [-20, 20]) {
        const hit = document.elementFromPoint(left + width / 2, top + height / 2 + away);
        if (hit?.closest("button, a") !== own) out.push(`${name}, ${away}px from its middle`);
      }
    }
    return out;
  });
  expect(missed).toEqual([]);
});

describe("a finger has 44px in both directions", () => {
  /** How far from its middle a thing still answers, to each side, in half pixels and up to 60. */
  const reach = (page: Page, selector: string) =>
    page.evaluate((one) => {
      const target = [...document.querySelectorAll<HTMLElement>(one)].find(
        (each) => each.offsetWidth > 0,
      );
      if (!target) return null;
      target.scrollIntoView({ block: "center", inline: "nearest" });
      const box = target.getBoundingClientRect();
      const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
      const far = (across: number, down: number) => {
        let away = 0;
        while (away < 60) {
          const hit = document.elementFromPoint(x + across * away, y + down * away);
          if (!hit || (hit !== target && !target.contains(hit))) break;
          away += 0.5;
        }
        return away;
      };
      return { across: far(-1, 0) + far(1, 0), down: far(0, -1) + far(0, 1) };
    }, selector);

  test.each([
    ["the app's name", "Sidebar", "Groups and badges", ".pg-brand", 1024],
    [
      "the button that folds the sidebar",
      "Sidebar",
      "Groups and badges",
      ".pg-sidebar-handle",
      1024,
    ],
    ["a link of the folded sidebar", "Sidebar", "Collapsed", ".pg-nav-link", 1024],
    ["a search field", "SearchField", undefined, ".pg-search-input", 390],
  ] as const)("%s", async (_, part, state, selector, width) => {
    const { page } = await open({ part, width, touch: true, ...(state ? { state } : {}) });
    const found = await reach(page, selector);
    expect(Math.min(found?.across ?? 0, found?.down ?? 0)).toBeGreaterThanOrEqual(43.5);
  });

  test("in the folded sidebar the app's icon and the button beside it share what there is", async () => {
    const { page } = await open({ part: "Sidebar", state: "Collapsed", width: 1024, touch: true });
    for (const selector of [".pg-brand", ".pg-sidebar-handle"]) {
      const found = await reach(page, selector);
      expect(found?.down).toBeGreaterThanOrEqual(43.5);
      // Between the page's edge and the first word of the page there are no more than 81px.
      expect(found?.across).toBeGreaterThanOrEqual(39.5);
    }
  });

  test("a switch whose label is hidden, small or not", async () => {
    const { page } = await open({ part: "Switch", width: 390 });
    for (const size of ["md", "sm"]) {
      await page.evaluate((one) => {
        const own = document
          .querySelector('.pg-switch[data-size="md"]')
          ?.cloneNode(true) as Element;
        own.setAttribute("data-bare", "");
        own.setAttribute("data-size", one);
        own.querySelector(".pg-switch-label")?.remove();
        own.id = `bare-${one}`;
        document.body.append(own);
      }, size);
      const found = await reach(page, `#bare-${size} .pg-switch-track`);
      expect(Math.min(found?.across ?? 0, found?.down ?? 0)).toBeGreaterThanOrEqual(43.5);
    }
  });

  test("a table's row that is one link, with nothing free between two", async () => {
    const { page } = await open({ part: "DataTable", width: 1024, touch: true });
    const pixels = await page.evaluate(() => {
      const box = document.querySelector('[data-state="Sorted, whole rows are links"]');
      const rows = [
        ...(box?.querySelectorAll<HTMLElement>("tbody .pg-table-row[data-link]") ?? []),
      ];
      rows[2]?.scrollIntoView({ block: "center" });
      const [from, to] = [rows[1]?.getBoundingClientRect(), rows[3]?.getBoundingClientRect()];
      if (!from || !to) return [];
      const hits = Array.from({ length: Math.ceil(to.bottom - from.top) }, (_, y) =>
        document.elementFromPoint(from.left + 200, Math.round(from.top) + y),
      );
      return [1, 2, 3].map(
        (row) =>
          hits.filter((hit) => hit?.closest("a")?.closest(".pg-table-row") === rows[row]).length,
      );
    });
    expect(pixels.slice(0, 2).every((count) => count >= 43)).toBe(true);
    // Whole pixels, from rows that begin between two.
    expect((pixels[0] ?? 0) + (pixels[1] ?? 0)).toBe(88);
  });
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

  /** What is drawn of the name and of the status, and what each of them needs. */
  const strip = async (name: string, status: string, more: { back: boolean; age: string }) => {
    const { page } = await open({
      part: "AppShell",
      state: "A way back beside a status",
      width: 320,
    });
    return page.evaluate(
      ([title, state, { back, age }]) => {
        const at = (selector: string) => document.querySelector<HTMLElement>(selector);
        const [named, said] = [at(".pg-strip-title"), at(".pg-strip-phone-status .pg-status-text")];
        const end = at(".pg-strip-end");
        if (!named || !said || !end) throw new Error("There is no strip");
        named.textContent = title;
        said.textContent = state;
        end.textContent = age;
        if (!back) at(".pg-strip-back")?.remove();
        const [own, other] = [named.getBoundingClientRect(), said.getBoundingClientRect()];
        return {
          name: { is: named.clientWidth, needs: named.scrollWidth },
          status: { is: said.clientWidth, needs: said.scrollWidth },
          apart: other.left - own.right,
          end: Math.max(other.right, end.getBoundingClientRect().right),
          page: document.documentElement.scrollWidth,
        };
      },
      [name, status, more] as const,
    );
  };

  test("a name and a status that both fit are both whole", async () => {
    for (const [name, status, more] of [
      ["Services", "3 down, 2 unknown", { back: false, age: "just now" }],
      ["Services", "3 down, 2 unknown", { back: true, age: "" }],
      ["example/a-long-name", "Up", { back: false, age: "just now" }],
    ] as const) {
      const shown = await strip(name, status, more);
      expect([name, shown.name.is, shown.status.is]).toEqual([
        name,
        shown.name.needs,
        shown.status.needs,
      ]);
      expect(shown.apart).toBeGreaterThanOrEqual(8);
      expect(shown.end).toBeLessThanOrEqual(320);
    }
  });

  test("a long status is cut, and the page's name stays whole or gets as much", async () => {
    const LONG = "Connected to the phone in the kitchen, 3 minutes behind";
    const short = await strip("Services", LONG, { back: true, age: "just now" });
    expect(short.name.is).toBe(short.name.needs);
    expect(short.status.is).toBeLessThan(short.status.needs);
    expect(short.status.is).toBeGreaterThan(60);
    const both = await strip("example/a-long-name-of-an-item", LONG, { back: true, age: "" });
    expect(both.name.is).toBeGreaterThan(100);
    // The status has a dot before its words, and is as wide with that.
    expect(Math.abs(both.name.is - both.status.is)).toBeLessThan(25);
    for (const { page, end } of [short, both]) expect([page, end <= 320]).toEqual([320, true]);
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
