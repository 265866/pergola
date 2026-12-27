import { describe, expect, test } from "bun:test";
import type { Locator, Page } from "playwright-core";
import { galleryPages } from "./harness";

const open = galleryPages();
const WATCH = "A watch list, edited in place";
const ACCOUNTS = "Accounts with rows of several lines";
const MANY = "A table of 160 rows";
const SERVICES = "70 compact rows with a wide drawing";

const box = async (found: Locator) => {
  const place = await found.first().boundingBox();
  if (!place) throw new Error("not drawn");
  return place;
};
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const focused = (page: Page) =>
  page.evaluate(() => {
    const { activeElement: active } = document;
    return active?.getAttribute("aria-label") ?? active?.textContent ?? null;
  });
/** Gives an element a mark that only the same element can still have later. */
const mark = (found: Locator) =>
  found.evaluate((element) => {
    (element as HTMLElement & { mark?: true }).mark = true;
  });
const marked = (found: Locator) =>
  found.evaluate((element) => (element as HTMLElement & { mark?: true }).mark === true);

describe("typing in a row", () => {
  test("survives new data, a sort, and the change to cards and back", async () => {
    const { page, problems } = await open({ part: "DataTable", state: WATCH });
    const field = page.getByRole("textbox", { name: "Note for sample/late-arrival" });
    await field.fill("half a tho");
    await field.evaluate((element) => (element as HTMLInputElement).setSelectionRange(2, 6));
    await mark(field);
    const kept = async () => ({
      same: await marked(field),
      ...(await field.evaluate((element) => {
        const input = element as HTMLInputElement;
        return {
          text: input.value,
          focus: input === document.activeElement,
          selected: [input.selectionStart, input.selectionEnd],
        };
      })),
    });
    const safe = { same: true, text: "half a tho", focus: true, selected: [2, 6] };
    // Pressed by script, so that the field keeps the focus a refresh on a timer would find.
    const press = (name: string) =>
      page.getByRole("button", { name }).evaluate((element) => (element as HTMLElement).click());

    await press("Refresh");
    expect(await kept()).toEqual(safe);
    for (const _ of ["up", "down"]) {
      await press("Item");
      expect(await kept()).toEqual(safe);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.getByRole("columnheader").first().getByRole("button").isVisible()).toBe(
      false,
    );
    expect(await kept()).toEqual(safe);
    await page.setViewportSize({ width: 1280, height: 800 });
    expect(await kept()).toEqual(safe);
    expect(problems).toEqual([]);
  });
});

describe("a row link", () => {
  test("covers the row, and the controls in the row are above it", async () => {
    const { page } = await open({ part: "DataTable", state: WATCH });
    const row = page.getByRole("row", { name: /example\/tools/ });
    const place = await box(row);
    // Between two cells, where there is no text and no control.
    await page.mouse.click(place.x + place.width * 0.6, place.y + place.height / 2);
    await page.waitForURL("**#/items/example/tools");

    await page.evaluate(() => history.replaceState(null, "", location.pathname + location.search));
    const keep = row.getByRole("switch");
    await keep.click();
    expect(await keep.getAttribute("aria-checked")).toBe("false");
    await row.getByRole("button", { name: "Edit the note of example/tools" }).click();
    await page.getByRole("textbox", { name: "Note for example/tools" }).waitFor();
    expect(new URL(page.url()).hash).toBe("");
  });

  test("opens a new tab on a middle click, as an anchor does", async () => {
    const { page } = await open({ part: "DataTable", state: WATCH });
    const place = await box(page.getByRole("row", { name: /example\/tools/ }));
    const [tab] = await Promise.all([
      page.context().waitForEvent("page"),
      page.mouse.click(place.x + place.width * 0.6, place.y + 10, { button: "middle" }),
    ]);
    expect(new URL(tab.url()).hash).toBe("#/items/example/tools");
  });
});

test("Tab goes through a row in reading order, and Undo gives focus back", async () => {
  const { page } = await open({ part: "DataTable", state: WATCH });
  await page.getByRole("link", { name: "example/tools" }).focus();
  const order = [];
  for (let press = 0; press < 3; press += 1) {
    await page.keyboard.press("Tab");
    order.push(await focused(page));
  }
  expect(order[0]).toContain("Keep releases");
  expect(order.slice(1)).toEqual(["Edit the note of example/tools", "Remove example/tools"]);
  await page.keyboard.press("Enter");
  expect(await focused(page)).toBe("Undo");
  await page.keyboard.press("Enter");
  expect(await focused(page)).toBe("example/tools");
});

test("a screen reader finds the same table in both layouts", async () => {
  const seen = [];
  for (const width of [1280, 390]) {
    const { page } = await open({ part: "DataTable", state: ACCOUNTS, width });
    const table = page.getByRole("table", { name: "Accounts" });
    seen.push({
      heads: await table
        .getByRole("columnheader")
        .evaluateAll((all) => all.map((head) => head.getAttribute("aria-label"))),
      rows: await table.getByRole("row").count(),
      named: await table.getByRole("rowheader").count(),
      cells: await table.getByRole("cell").count(),
      sorted: await table.getByRole("columnheader", { name: "Stage" }).getAttribute("aria-sort"),
    });
  }
  expect(seen[0]?.heads).toHaveLength(6);
  expect(seen[0]).toMatchObject({ rows: 7, named: 6, cells: 30, sorted: "ascending" });
  expect(seen[1]).toEqual(seen[0]);
});

describe("on a phone", () => {
  test("the menu above the cards sorts, and turns the sort around", async () => {
    const { page } = await open({ part: "DataTable", state: ACCOUNTS, width: 390 });
    const first = () => page.getByRole("rowheader").first().textContent();
    expect(await first()).toContain("Velvet Acorn");
    await page.getByRole("combobox", { name: /Sort by/ }).selectOption({ label: "Account" });
    expect(await first()).toContain("Copper Finch");
    await page.getByRole("button", { name: "Ascending" }).tap();
    expect(await first()).toContain("Velvet Acorn");
    expect(await page.getByRole("button", { name: "Descending" }).isVisible()).toBe(true);
  });

  test("nothing hidden in the header takes a Tab stop", async () => {
    const { page } = await open({ part: "DataTable", state: ACCOUNTS, width: 390 });
    for (let press = 0; press < 12; press += 1) {
      await page.keyboard.press("Tab");
      expect(
        await page.evaluate(() => Boolean(document.activeElement?.closest("[role=columnheader]"))),
      ).toBe(false);
    }
  });

  test("everything fits 320px, long and unbroken text too", async () => {
    for (const part of ["DataTable", "FilterBar", "SearchField", "Pagination"]) {
      const { default: gallery } = await import(`../../gallery/parts/${part}.tsx`);
      const states: { name: string; solo?: boolean }[] = gallery.states;
      const solos = states.filter(({ solo }) => solo).map(({ name }) => name);
      for (const state of [undefined, ...solos]) {
        const { page } = await open({ part, width: 320, height: 568, ...(state ? { state } : {}) });
        expect({ part, state, sideways: await sideways(page) }).toEqual({
          part,
          state,
          sideways: 0,
        });
        // The box clips, so a cell could be cut there without the page growing.
        const cut = await page.evaluate(() =>
          [...document.querySelectorAll<HTMLElement>(".pg-table-box")]
            .filter((table) => table.dataset.cards !== "never")
            .flatMap((table) => {
              const { right } = table.getBoundingClientRect();
              return [...table.querySelectorAll<HTMLElement>("td, th, button, a, input")]
                .filter((one) => !one.closest("thead") && !one.closest(".pg-segments"))
                .filter((one) => one.getBoundingClientRect().right > right + 0.5)
                .map((one) => one.textContent);
            }),
        );
        expect({ part, state, cut }).toEqual({ part, state, cut: [] });
      }
    }
  });

  test("rows and what is in them are big enough for a finger", async () => {
    const { page } = await open({ part: "DataTable", state: SERVICES, width: 390 });
    const heights = await page
      .locator(".pg-table-row")
      .evaluateAll((all) => all.map((row) => row.getBoundingClientRect().height));
    expect(heights).toHaveLength(70);
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);

    // Held sideways it is a table again, and compact is for a mouse.
    await page.setViewportSize({ width: 740, height: 390 });
    expect(await page.locator(".pg-table-sort-menu").isVisible()).toBe(false);
    expect((await box(page.getByRole("row", { name: /Calendar 1/ }))).height).toBe(44);
  });
});

test("the table follows its own width, not the window's", async () => {
  const { page } = await open({ part: "DataTable", state: SERVICES, width: 1280 });
  const shown = async (width: number) => {
    await page
      .locator(".g-frame")
      .evaluate((frame, size) => Object.assign(frame.style, { width: `${size + 2}px` }), width);
    const heads = page.locator(".pg-table-head-cell");
    const names = await heads.evaluateAll((all) =>
      all.filter((head) => head.checkVisibility()).map((head) => head.getAttribute("aria-label")),
    );
    const cards = await page.locator(".pg-table-sort-menu").isVisible();
    return cards ? "cards" : names.length;
  };
  expect(await shown(1000)).toBe(6);
  expect(await shown(900)).toBe(5);
  expect(await shown(700)).toBe(4);
  expect(await shown(580)).toBe(3);
  expect(await shown(562)).toBe(3);
  expect(await shown(556)).toBe("cards");
});

test("rows are 28px, and a group's own values stand under their columns", async () => {
  const { page } = await open({ part: "DataTable", state: SERVICES });
  const row = await box(page.getByRole("row", { name: /Calendar 1/ }));
  expect(row.height).toBe(28);
  const line = page.locator(".pg-table-group").nth(1);
  for (const width of [1280, 900, 700]) {
    await page.setViewportSize({ width, height: 800 });
    const head = await box(page.getByRole("columnheader", { name: "Last 7 days" }));
    const drawn = await box(line.locator("svg").last());
    const cell = await box(page.locator('.pg-table-row [data-line="2"]'));
    expect({ width, x: drawn.x, size: drawn.width }).toEqual({
      width,
      x: head.x,
      size: head.width,
    });
    expect({ width, x: cell.x }).toEqual({ width, x: head.x });
  }
});

test("the header stays under the page strip, and rows pass behind it", async () => {
  const { page } = await open({ part: "Example", state: "Overview", height: 320 });
  await page.evaluate(() => {
    document
      .querySelector<HTMLElement>(".pg-page-content")
      ?.style.setProperty("min-height", "2000px");
  });
  const table = await box(page.getByRole("table"));
  await page.evaluate((top) => window.scrollTo(0, top + 20), table.y);
  const strip = await box(page.locator(".pg-strip"));
  const head = await box(page.locator(".pg-table-head"));
  expect(head.y).toBeCloseTo(strip.y + strip.height, 0);
  const above = await page.evaluate(
    ({ x, y }) => Boolean(document.elementFromPoint(x, y)?.closest("thead")),
    { x: head.x + 30, y: head.y + 12 },
  );
  expect(above).toBe(true);
});

test("the header stays right under a banner, the strip and tabs that stay", async () => {
  const { page } = await open({
    part: "DataTable",
    state: "Under a banner, the strip and tabs that stay",
  });
  const bars = [".pg-shell-banner", ".pg-strip", ".pg-tabs", ".pg-table-head"];
  for (const down of [700, 1200]) {
    await page.evaluate((top) => window.scrollTo(0, top), down);
    let edge = 0;
    for (const bar of bars) {
      const { y, height } = await box(page.locator(bar));
      expect({ bar, y: Math.round(y) }).toEqual({ bar, y: Math.round(edge) });
      edge = y + height;
    }
    const inHead = await page.evaluate(
      ([x, y]) => Boolean(document.elementFromPoint(x ?? 0, y ?? 0)?.closest("thead")),
      [600, edge - 6],
    );
    expect(inHead).toBe(true);
  }
});

test("Shift+Tab never leaves a focused row under the header", async () => {
  const { page } = await open({ part: "DataTable", state: SERVICES, height: 500 });
  await page.getByRole("link", { name: /Metrics 8/ }).focus();
  const hidden = [];
  for (let press = 0; press < 40; press += 1) {
    await page.keyboard.press("Shift+Tab");
    const gap = await page.evaluate(() => {
      const row = document.activeElement?.closest(".pg-table-row");
      const head = document.querySelector(".pg-table-head");
      if (!row || !head) return 0;
      return row.getBoundingClientRect().top - head.getBoundingClientRect().bottom;
    });
    if (gap < -1) hidden.push(gap);
  }
  expect(hidden).toEqual([]);
});

test("a table that scrolls sideways says so, and a keyboard can scroll it", async () => {
  const { page } = await open({ part: "DataTable", width: 390 });
  const state = page.locator('[data-state="Scrolls sideways instead of becoming cards"]');
  const region = state.getByRole("group", { name: "Watched items" });
  expect(await region.getAttribute("tabindex")).toBe("0");
  expect(await state.getByText("Scroll sideways for more").isVisible()).toBe(true);
  const edge = state.locator(".pg-table-sideways");
  expect(await edge.getAttribute("data-more")).toBe("end");
  await region.evaluate((element) => element.scrollTo(element.scrollWidth, 0));
  await state.locator('[data-more="start"]').waitFor();
  // Columns line up although rows are separate grids.
  const starts = await state
    .locator("tr")
    .evaluateAll((rows) =>
      rows.map((row) =>
        [...row.children].map((cell) => Math.round(cell.getBoundingClientRect().x)).join(),
      ),
    );
  expect(new Set(starts).size).toBe(1);

  const wide = await open({ part: "DataTable", width: 1280 });
  const roomy = wide.page.locator('[data-state="Scrolls sideways instead of becoming cards"]');
  expect(await roomy.locator("[tabindex]").count()).toBe(0);
});

test("the search key focuses the field, and the hint is only for keyboards", async () => {
  const { page } = await open({ part: "SearchField" });
  const field = page.getByRole("searchbox").first();
  await page.keyboard.press("/");
  expect(await page.evaluate(() => document.activeElement?.getAttribute("type"))).toBe("search");
  expect(await page.locator(".pg-search-hint").first().isVisible()).toBe(true);
  await field.fill("tools");
  await page.keyboard.press("Escape");
  expect(await field.inputValue()).toBe("");

  const phone = await open({ part: "SearchField", width: 390 });
  expect(await phone.page.locator(".pg-search-hint").first().isVisible()).toBe(false);
  const size = await phone.page
    .getByRole("searchbox")
    .first()
    .evaluate((element) => ({
      font: getComputedStyle(element).fontSize,
      height: element.parentElement?.getBoundingClientRect().height,
    }));
  expect(size).toEqual({ font: "16px", height: 44 });
  const small = await box(phone.page.locator('.pg-search[data-size="sm"]'));
  expect(small.height).toBe(44);
});

test("filters on a phone: the action, the search, then the rest", async () => {
  const { page } = await open({ part: "FilterBar", width: 390 });
  const bar = page.locator("search").first();
  const [action, search, status] = [
    await box(bar.getByRole("button", { name: "Add item" })),
    await box(bar.getByRole("searchbox")),
    await box(bar.getByRole("radiogroup")),
  ];
  expect(action.y).toBeLessThan(search.y);
  expect(search.y).toBeLessThan(status.y);
  expect(status.width).toBeGreaterThan(340);
});

test("LoadMore loads by itself in view, one part at a time", async () => {
  const { page } = await open({ part: "Pagination", state: "Loads by itself", height: 100 });
  const rows = page.locator("li");
  // Ten entries fit in the space it looks ahead. After twenty it waits for the reader.
  await rows.nth(19).waitFor();
  while (!(await page.getByText("Start of history").isVisible())) {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(20);
  }
  expect(await rows.count()).toBe(40);
  expect(await page.locator("[data-asked]").getAttribute("data-asked")).toBe("3");
});

describe("a long table", () => {
  const isLeftOut = (row: Locator) =>
    row.evaluate(
      (element) => !element.children[0]?.checkVisibility({ contentVisibilityAuto: true }),
    );
  const settled = (page: Page) =>
    page.waitForFunction(() => !document.querySelector("[data-settling]"));
  /** Stops the browser's idle time and the deadline, so the page stays as it is just after a press. */
  const holdIdle = (page: Page) =>
    page.evaluate(() => {
      const waiting: (() => void)[] = [];
      window.requestIdleCallback = (run) => waiting.push(run as () => void);
      const later = window.setTimeout.bind(window) as (...all: unknown[]) => number;
      window.setTimeout = ((...all: unknown[]) =>
        all[1] === 1000 ? 0 : later(...all)) as typeof window.setTimeout;
      Object.assign(window, {
        goOn: () => {
          for (const run of waiting.splice(0)) run();
        },
      });
    });
  const goOn = (page: Page) =>
    page.waitForFunction(() => {
      (window as unknown as { goOn: () => void }).goOn();
      return !document.querySelector("[data-settling]");
    });

  for (const width of [1280, 390]) {
    test(`answers a sort with the rows in view, and soon has all of them at ${width}px`, async () => {
      const { page, problems } = await open({ part: "Example", state: MANY, width });
      const session = await page.context().newCDPSession(page);
      const spoken = async () => {
        const { nodes } = await session.send("Accessibility.getFullAXTree");
        return nodes
          .filter(({ ignored }) => !ignored)
          .map(({ role, name }) => `${role?.value}: ${name?.value}`)
          .filter((words) => /^(?:row|rowheader|cell|link|time): /.test(words));
      };
      const height = () => page.evaluate(() => document.documentElement.scrollHeight);
      const press = () =>
        page
          .getByRole("columnheader", { name: "Item", includeHidden: true })
          .getByRole("button", { includeHidden: true })
          .evaluate((element) => (element as HTMLElement).click());
      await settled(page);
      const rows = page.locator(".pg-table-row");
      const [tall, first] = [await height(), (await spoken()).sort()];
      expect(first.filter((words) => words.startsWith("link: "))).toHaveLength(160);

      await holdIdle(page);
      await press();
      await page.waitForTimeout(100);
      expect(await isLeftOut(rows.first())).toBe(false);
      expect(await isLeftOut(rows.last())).toBe(true);
      expect(await height()).toBe(tall);
      await rows.last().scrollIntoViewIfNeeded();
      await page.waitForTimeout(50);
      expect(await isLeftOut(rows.last())).toBe(false);
      await goOn(page);
      expect(await isLeftOut(rows.nth(120))).toBe(false);
      expect(
        await rows.evaluateAll((all) => all.filter((row) => row.style.length > 0).length),
      ).toBe(0);
      expect(await height()).toBe(tall);
      expect((await spoken()).sort()).toEqual(first);
      expect(problems).toEqual([]);
    });
  }

  test("a second press before it has settled starts it again, and it still ends", async () => {
    const { page } = await open({ part: "Example", state: MANY });
    await settled(page);
    const sort = page.getByRole("columnheader", { name: "Item" }).getByRole("button");
    for (let press = 0; press < 5; press += 1) await sort.click();
    await settled(page);
    expect(await isLeftOut(page.locator(".pg-table-row").last())).toBe(false);
  });

  test("has every row back within a second when the browser is never idle", async () => {
    const { page } = await open({ part: "Example", state: MANY });
    await settled(page);
    await page.evaluate(() => {
      window.requestIdleCallback = () => 0;
    });
    const took = await page.evaluate(async () => {
      const button = document.querySelector<HTMLElement>("th button[aria-labelledby]");
      const from = performance.now();
      button?.click();
      await new Promise((next) => setTimeout(next, 0));
      const isSettling = () => document.querySelector("[data-settling]") !== null;
      if (!isSettling()) return -1;
      while (isSettling()) await new Promise((next) => setTimeout(next, 10));
      return performance.now() - from;
    });
    expect(took).toBeGreaterThan(500);
    expect(took).toBeLessThan(1500);
    expect(await isLeftOut(page.locator(".pg-table-row").last())).toBe(false);
  });

  test("has every row back at once when the tab is hidden, and never starts in one", async () => {
    const { page } = await open({ part: "Example", state: MANY });
    await settled(page);
    const states = await page.evaluate(async () => {
      window.requestIdleCallback = () => 0;
      const landed = () => new Promise((next) => setTimeout(next, 0));
      const button = document.querySelector<HTMLElement>("th button[aria-labelledby]");
      const isSettling = () => document.querySelector("[data-settling]") !== null;
      button?.click();
      await landed();
      const seen = [isSettling()];
      Object.defineProperty(document, "hidden", { configurable: true, value: true });
      document.dispatchEvent(new Event("visibilitychange"));
      seen.push(isSettling());
      button?.click();
      await landed();
      seen.push(isSettling());
      return seen;
    });
    expect(states).toEqual([true, false, false]);
    expect(await isLeftOut(page.locator(".pg-table-row").last())).toBe(false);
  });

  test("does not make another table wait, and is itself back within a second of the first press", async () => {
    const { page } = await open({ part: "Example", state: "Two tables of 160 rows" });
    await settled(page);
    const seen = await page.evaluate(async () => {
      window.requestIdleCallback = () => 0;
      const boxes = [...document.querySelectorAll(".pg-table-box")];
      const isWhole = (box: Element | undefined) =>
        [...(box?.querySelectorAll(".pg-table-row:last-child > .pg-table-cell") ?? [])].every(
          (cell) => cell.checkVisibility({ contentVisibilityAuto: true }),
        );
      const button = boxes[1]?.querySelector<HTMLElement>("th button");
      const from = performance.now();
      let [first, second, other] = [Number.POSITIVE_INFINITY, false, true];
      for (let turn = 0; turn < 5; turn += 1) {
        button?.click();
        const until = performance.now() + 300;
        while (performance.now() < until) {
          await new Promise((next) => setTimeout(next, 20));
          other &&= isWhole(boxes[0]);
          if (!isWhole(boxes[1])) second = true;
          else if (second) first = Math.min(first, performance.now() - from);
        }
      }
      return { other, waited: second, first };
    });
    expect(seen.other).toBe(true);
    expect(seen.waited).toBe(true);
    expect(seen.first).toBeLessThan(1300);
  });

  test("goes to paper whole, even before it has settled", async () => {
    const { page } = await open({ part: "Example", state: MANY });
    await settled(page);
    await holdIdle(page);
    await page.getByRole("columnheader", { name: "Item" }).getByRole("button").click();
    await page.waitForTimeout(100);
    expect(await isLeftOut(page.locator(".pg-table-row").last())).toBe(true);
    await page.emulateMedia({ media: "print" });
    expect(await isLeftOut(page.locator(".pg-table-row").last())).toBe(false);
  });
});

test("cards stand beside each other where they fit, and one under the other where they do not", async () => {
  const state = "Cards beside each other, where they fit";
  const read = async (width: number) => {
    const { page } = await open({ part: "DataTable", width });
    const table = page.locator(`[data-state="${state}"] .pg-table-box`);
    const boxes = await table.locator(".pg-table-row").evaluateAll((rows) =>
      rows.map((row) => {
        const { left, top, width, height } = row.getBoundingClientRect();
        return { left, top, width, height };
      }),
    );
    const room = await table.evaluate((box) => box.clientWidth);
    return { boxes, room, table };
  };
  const { boxes, room } = await read(1100);
  const [first, second, third] = boxes;
  expect(first?.top).toBe(second?.top as number);
  expect(first?.height).toBe(second?.height as number);
  expect((second?.left ?? 0) - (first?.left ?? 0)).toBeCloseTo((first?.width ?? 0) + 1, 0);
  expect(first?.width).toBeGreaterThanOrEqual(300);
  const across = Math.floor((room + 1) / 301);
  expect(across).toBeGreaterThan(2);
  expect(third?.top).toBe(first?.top as number);
  expect(boxes[across]?.top).toBeGreaterThan(first?.top as number);
  // The first of the second group has a line below, and needs all of the width.
  expect(boxes.at(-2)?.width).toBeCloseTo(room, 0);
  const phone = await read(390);
  expect(new Set(phone.boxes.map(({ left, width }) => `${left} ${width}`)).size).toBe(1);
  expect(phone.boxes[0]?.width).toBeCloseTo(phone.room, 0);
});

test("a note under a linked name is cut by itself, and a press on it still opens the row", async () => {
  const { page } = await open({ part: "DataTable" });
  const table = page.locator('[data-state="An icon before the link, and a note under it"]');
  const link = table.getByRole("link").first();
  const note = table.locator(".pg-table-under").first();
  await note.scrollIntoViewIfNeeded();
  const [a, b] = [await box(link), await box(note)];
  expect(b.y).toBeGreaterThanOrEqual(a.y + a.height - 2);
  expect(Math.round(b.x)).toBe(Math.round(a.x));
  await page.mouse.click(b.x + 5, b.y + 5);
  await page.waitForURL(/#example\/emulator$/);
});

test("the sort menu cuts no name on a narrow phone", async () => {
  const { page } = await open({ part: "DataTable", width: 320 });
  const cut = await page.locator(".pg-table-sort-menu").evaluateAll((menus) =>
    menus.flatMap((menu) => {
      const select = menu.querySelector<HTMLElement>(".pg-select-trigger");
      if (!select || menu.getBoundingClientRect().width === 0) return [];
      const { width } = select.getBoundingClientRect();
      const copy = select.cloneNode(true) as HTMLElement;
      copy.style.cssText = "position:absolute;width:max-content";
      select.after(copy);
      const wanted = copy.getBoundingClientRect().width;
      copy.remove();
      return width < wanted - 1 ? [{ width, wanted }] : [];
    }),
  );
  expect(cut).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test("more to load has room around it under the rows of a section", async () => {
  const { page } = await open({ part: "Pagination" });
  const state = page.locator('[data-state="Under rows, in a section"]');
  const frame = await box(state.locator(".pg-section-body"));
  const button = await box(state.getByRole("button"));
  expect(button.y + button.height).toBeLessThanOrEqual(frame.y + frame.height - 8);
  const row = await box(state.getByText("Copied sample/tile-engine"));
  const note = await box(state.getByText("2 of 1,204"));
  expect(Math.abs(note.x - row.x)).toBeLessThanOrEqual(1);
});

test("a control stands as well in a box of the app's own as right in its cell", async () => {
  const { page } = await open({ part: "DataTable", width: 1280 });
  const off = await page.evaluate(() => {
    const cell = document.querySelector<HTMLElement>("tbody .pg-table-row .pg-table-cell");
    const row = cell?.closest(".pg-table-row");
    if (!cell || !row) return null;
    const control =
      '<div class="pg-switch" data-size="sm" data-bare><span class="pg-switch-row"><button type="button" class="pg-switch-track"></button></span></div>';
    const at = (html: string) => {
      cell.innerHTML = html;
      const own = cell.querySelector(".pg-switch-track")?.getBoundingClientRect();
      const all = row.getBoundingClientRect();
      return own ? own.top + own.height / 2 - (all.top + all.height / 2) : Number.NaN;
    };
    const right = at(control);
    return [
      `<span>${control}</span>`,
      `<span><span>${control}</span> on</span>`,
      `<span style="display:inline-flex;align-items:center;gap:8px">${control}<span role="status"></span></span>`,
      `<div>${control}</div>`,
    ].map((html) => Math.abs(at(html) - right));
  });
  expect(Math.max(...(off ?? [99]))).toBeLessThan(0.6);
});
