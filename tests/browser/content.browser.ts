import { describe, expect, test } from "bun:test";
import type { Locator, Page } from "playwright-core";
import { PARTS } from "../../contract/parts";
import { staticCss } from "../../tools/build-static";
import { galleryPages } from "./harness";

const open = galleryPages();

const state = (page: Page, name: string) => page.locator(`[data-state="${name}"]`);
const box = async (found: Locator) => {
  const area = await found.boundingBox();
  if (!area) throw new Error("not drawn");
  return area;
};
const focused = (found: Locator) => found.evaluate((element) => element === document.activeElement);

const LINES = { desktop: 1280, phone: 390 };

describe("heights hold still while loading", () => {
  for (const [name, width] of Object.entries(LINES)) {
    test(`Headline and StatTiles on a ${name}`, async () => {
      const { page } = await open({ part: "Headline", width });
      const headline = (which: string) => box(state(page, which).locator(".pg-headline"));
      expect((await headline("Loading")).height).toBe((await headline("Good")).height);

      const { page: tiles } = await open({ part: "StatTiles", width });
      const height = async (which: string) =>
        (await box(state(tiles, which).locator(".pg-stats"))).height;
      expect(await height("First load")).toBe(await height("Tiles, one of them a link"));
    });

    test(`NeedsYouList on a ${name}`, async () => {
      const { page } = await open({ part: "NeedsYouList", width });
      const heights = (which: string) =>
        state(page, which)
          .locator(".pg-needs-item")
          .evaluateAll((items) => items.map((item) => item.getBoundingClientRect().height));
      const [real, waiting] = [await heights("Two items"), await heights("First load")];
      expect(waiting).toHaveLength(real.length);
      // The second item fits its lines everywhere. The first may wrap on a phone.
      expect(Math.abs((waiting[1] ?? 0) - (real[1] ?? 0))).toBeLessThanOrEqual(1);
    });
  }
});

describe("NeedsYouList", () => {
  const live = { part: "NeedsYouList", state: "A fix that removes its item" };

  test("the result takes the focus its button had, and is read out once", async () => {
    const { page, problems } = await open(live);
    await page.evaluate(() => {
      const said: string[] = [];
      Object.assign(window, { said });
      const region = document.querySelector('[role="status"]');
      if (!region) throw new Error("nothing announces the results");
      new MutationObserver((records) => {
        for (const { addedNodes } of records) {
          for (const node of addedNodes) if (node.textContent) said.push(node.textContent);
        }
      }).observe(region, { childList: true, subtree: true, characterData: true });
    });
    const button = page.getByRole("button", { name: "Back up now: The backup of photos" });
    await button.focus();
    await page.keyboard.press("Enter");
    const result = page.locator('.pg-needs-item[data-state="gone"] .pg-needs-head');
    await result.waitFor();
    await button.waitFor({ state: "detached" });
    expect(await focused(result)).toBe(true);
    await page.keyboard.press("Tab");
    const next = page.getByRole("button", { name: "Back up now: The backup of notes" });
    expect(await focused(next)).toBe(true);
    // Longer than the shared clock's tick, which draws the list again.
    await page.waitForTimeout(1200);
    expect(await page.evaluate(() => (window as unknown as { said: string[] }).said)).toEqual([
      "The backup of photos did not run: Backed up photos",
    ]);
    expect(problems).toEqual([]);
  });

  test("a failure leaves the focus on its button", async () => {
    const { page } = await open(live);
    const button = page.getByRole("button", { name: "Back up now: The backup of music" });
    await button.focus();
    await page.keyboard.press("Enter");
    await page.locator('.pg-needs-result[data-state="failed"]').waitFor();
    expect(await focused(button)).toBe(true);
    expect(await button.getAttribute("aria-busy")).toBeNull();
  });

  test("on a phone only the first detail is open, and a tap opens another", async () => {
    const { page } = await open({ part: "NeedsYouList", width: 390, height: 844 });
    const list = state(page, "Two items");
    const details = list.locator(".pg-needs-detail");
    expect(await details.nth(0).isVisible()).toBe(true);
    expect(await details.nth(1).isVisible()).toBe(false);
    expect(await list.getByText("Check", { exact: true }).isVisible()).toBe(true);
    const toggle = list.getByRole("button", { name: "Details: sample/speech-small" });
    expect(await toggle.getAttribute("aria-expanded")).toBe("false");
    await list.getByText("sample/speech-small keeps failing").tap({ force: true });
    expect(await details.nth(1).isVisible()).toBe(true);
    expect(await toggle.getAttribute("aria-expanded")).toBe("true");
  });

  test("on a desktop every detail shows, and nothing toggles it", async () => {
    const { page } = await open({ part: "NeedsYouList" });
    const list = state(page, "Two items");
    expect(await list.locator(".pg-needs-detail").nth(1).isVisible()).toBe(true);
    expect(await list.locator(".pg-needs-toggle").first().isVisible()).toBe(false);
  });
});

describe("one link for a whole row, card or tile", () => {
  const cases = [
    { part: "ListRow", host: ".pg-row[data-selected]", hash: "#emulator", button: "Keep" },
    {
      part: "Card",
      host: '.pg-card[data-link]:has-text("Worker 2")',
      hash: "#worker-2",
      button: "Restart",
    },
    {
      part: "StatTiles",
      host: '.pg-stat[data-link]:has-text("Blocked")',
      hash: "#blocked",
      button: "Unblock all",
    },
  ];
  for (const { part, host, hash, button } of cases) {
    test(part, async () => {
      const { page } = await open({ part, height: 1600 });
      const area = await box(page.locator(host));
      const control = page.locator(host).getByRole("button", { name: button });
      await control.click();
      expect(await page.evaluate(() => location.hash)).toBe("");
      // Near a corner, far from the words of the link.
      await page.mouse.click(area.x + area.width - 5, area.y + area.height - 4);
      expect(await page.evaluate(() => location.hash)).toBe(hash);
      await page.keyboard.press("Tab");
      expect(await focused(control)).toBe(true);
    });
  }

  test("a row that opens does so from anywhere but its buttons", async () => {
    const { page } = await open({ part: "ListRow", height: 1600 });
    const list = page.getByRole("list", { name: "Folders" });
    const toggle = list.getByRole("button", { name: "Three files changed" });
    await list.getByRole("button", { name: "Remove" }).click();
    expect(await toggle.getAttribute("aria-expanded")).toBe("true");
    const row = await box(list.locator(".pg-row-inside").first());
    await page.mouse.click(row.x + row.width / 2, row.y + 4);
    expect(await toggle.getAttribute("aria-expanded")).toBe("false");
  });
});

describe("code is never changed", () => {
  test("a cut text copies whole, and only cuts where it must", async () => {
    const { page } = await open({ part: "CodeText" });
    const cut = page.locator('.pg-code[data-overflow="middle"]');
    const path = "/srv/copies/2026/12/26/example/emulator/objects/pack";
    const read = (index: number) =>
      cut.nth(index).evaluate((element) => {
        const selection = getSelection();
        selection?.selectAllChildren(element);
        const start = element.querySelector(".pg-code-start");
        return {
          copied: selection?.toString(),
          cut: start !== null && start.scrollHeight > start.clientHeight + 1,
          wide: element.getBoundingClientRect().width,
        };
      });
    expect(await read(0)).toMatchObject({ copied: path, cut: false });
    const narrow = await read(1);
    expect(narrow).toMatchObject({ copied: path, cut: true });
    expect(narrow.wide).toBeLessThanOrEqual(200);
    expect(await read(2)).toMatchObject({ copied: "/srv/copies", cut: false });
  });

  test("a block that scrolls can be reached with the keyboard, and one that fits is no stop", async () => {
    const { page } = await open({ part: "CodeText", width: 390, height: 844 });
    const scrolls = state(page, "Block that scrolls both ways, without a head").locator("pre");
    const fits = state(page, "Block, with its secret hidden").locator("pre");
    await page.waitForFunction(() => document.querySelector('pre[tabindex="0"]') !== null);
    expect(await scrolls.getAttribute("tabindex")).toBe("0");
    expect(await fits.getAttribute("tabindex")).toBeNull();
  });
});

test("Show all appears only where text is hidden, also after a resize", async () => {
  const { page } = await open({ part: "Collapsible" });
  const more = page.getByRole("button", { name: "Show all" });
  expect(await more.count()).toBe(1);
  const text = page.locator(".pg-clamp-text").first();
  const before = (await box(text)).height;
  await more.click();
  expect((await box(text)).height).toBeGreaterThan(before);
  await page.getByRole("button", { name: "Show less" }).click();
  await page
    .locator(".g-column")
    .last()
    .evaluate((column) => {
      column.style.maxWidth = "none";
    });
  await more.waitFor({ state: "detached" });
});

test("a dot never starts a line", async () => {
  for (const [part, item] of [
    ["MetaRow", ".pg-meta-item"],
    ["Headline", ".pg-headline-part"],
  ] as const) {
    const { page } = await open({ part, width: 320 });
    const shown = await page.evaluate((selector) => {
      const lines = new Map<Element, number>();
      return [...document.querySelectorAll<HTMLElement>(selector)].flatMap((fact) => {
        const parent = fact.parentElement as HTMLElement;
        const first = lines.get(parent) !== fact.offsetTop;
        lines.set(parent, fact.offsetTop);
        const cut = (parent.parentElement as HTMLElement).getBoundingClientRect().left - 4;
        const dot = fact.getBoundingClientRect().left + 7 + 3;
        return first && dot > cut ? [fact.textContent] : [];
      });
    }, item);
    expect({ part, shown }).toEqual({ part, shown: [] });
  }
});

test("a heading that takes focus from script draws no ring", async () => {
  const { page } = await open({ part: "Headline" });
  await page.keyboard.press("Tab");
  const heading = page.getByRole("heading", { level: 1 }).first();
  await heading.focus();
  expect(await focused(heading)).toBe(true);
  expect(await heading.evaluate((element) => getComputedStyle(element).outlineStyle)).toBe("none");
});

test("a callout looks right with static.css alone", async () => {
  const gallery = await open({ part: "Callout" });
  const page = gallery.page;
  const callout = page.locator(".pg-callout[data-tone=danger]").first();
  const look = (one: Locator) =>
    one.evaluate((element) => {
      const { backgroundColor, borderTopColor, padding, display } = getComputedStyle(element);
      const title = element.querySelector(".pg-callout-title");
      const icon = element.querySelector(".pg-callout-icon");
      return {
        backgroundColor,
        borderTopColor,
        padding,
        display,
        title: title && getComputedStyle(title).color,
        icon: icon && getComputedStyle(icon).color,
        height: element.getBoundingClientRect().height,
      };
    });
  const expected = await look(callout);
  const html = await callout.evaluate((element) => element.outerHTML);
  expect(html).not.toContain("style=");
  const css = await staticCss();
  await page.goto("about:blank");
  await page.setContent(`<!doctype html><style>${css}</style>${html}`);
  // Another font is there, so only the height may be off by a little.
  const { height, ...rest } = await look(page.locator(".pg-callout"));
  const { height: right, ...same } = expected;
  expect(rest).toEqual(same);
  expect(Math.abs(height - right)).toBeLessThanOrEqual(2);
});

describe("on a very narrow phone", () => {
  const slugs = PARTS.filter(({ group }) => group === "B").map(({ slug }) => slug);
  test.concurrent.each(slugs)("%s fits", async (part) => {
    const { default: gallery } = await import(`../../gallery/parts/${part}.tsx`);
    const states: { name: string; solo?: boolean }[] = gallery.states;
    for (const solo of [undefined, ...states.filter((one) => one.solo).map((one) => one.name)]) {
      const { page } = await open({
        part,
        width: 320,
        height: 568,
        ...(solo === undefined ? {} : { state: solo }),
      });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    }
  });

  test("everything a finger presses answers to 44px", async () => {
    for (const part of ["NeedsYouList", "Headline", "ListRow", "Badge", "Collapsible"]) {
      const { page } = await open({ part, width: 390, height: 844 });
      const small = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>("#root button, #root a")]
          .filter((element) => element.checkVisibility())
          .filter((element) => {
            const heights = [element, "::before", "::after"].map((one) =>
              typeof one === "string"
                ? Number.parseFloat(getComputedStyle(element, one).height) || 0
                : one.getBoundingClientRect().height,
            );
            return Math.max(...heights) < 43.5;
          })
          .map((element) => element.outerHTML.slice(0, 160)),
      );
      expect({ part, small }).toEqual({ part, small: [] });
    }
  });
});

const PROSE = `<main class="pg-prose" data-page>
  <h1>Reading the numbers</h1>
  <p>Ask with <code>GET /api/items</code>, and send the key you were <a href="#key">given</a>.</p>
  <h2>What comes back</h2>
  <ul><li>One item for each name.</li><li>Nothing for a name that is not known.
    <ol><li>Try again later.</li></ol></li></ul>
  <pre><code>{ "name": "example/tools", "copiedAt": 1767225600, "status": "up", "bytes": 29000000, "kind": "model" }</code></pre>
  <blockquote><p>Every time is in seconds.</p></blockquote>
  <div class="pg-prose-wide" role="region" aria-label="Fields" tabindex="0"><table>
    <caption>Fields</caption>
    <thead><tr><th>Field</th><th>Kind</th><th>Example</th><th>What it holds</th></tr></thead>
    <tbody>
      <tr><th scope="row"><code>name</code></th><td>text</td><td><code>example/tools</code></td><td>The item's name.</td></tr>
      <tr><th scope="row"><code>copiedAt</code></th><td>number</td><td><code>1767225600</code></td><td>When it was last copied.</td></tr>
    </tbody>
  </table></div>
  <dl><dt>Copy</dt><dd>What is kept here.</dd></dl>
  <hr>
  <p><a class="pg-button" data-variant="primary" data-size="md" href="#go"><span class="pg-button-label">Get a key</span></a></p>
</main>`;

test("running text and a plain table look right with static.css alone", async () => {
  const css = await staticCss();
  const { page } = await open({ part: "Callout" });
  await page.goto("about:blank");
  await page.setContent(
    `<!doctype html><meta name="viewport" content="width=device-width"><style>${css}</style>${PROSE}`,
  );
  const style = (selector: string, name: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((element, key) => getComputedStyle(element).getPropertyValue(key), name);
  const size = async (selector: string) => Number.parseFloat(await style(selector, "font-size"));
  expect(await size("h1")).toBeGreaterThan(await size("h2"));
  expect(await size("h2")).toBeGreaterThan(await size("p"));
  expect(await style("p > code", "font-family")).toContain("mono");
  expect(await style("pre", "border-top-width")).toBe("1px");
  expect(await style("pre > code", "background-color")).toBe("rgba(0, 0, 0, 0)");
  expect(await style("td", "border-bottom-width")).toBe("1px");
  expect(await style("p > a", "text-decoration-line")).toBe("underline");
  // What has a class keeps its own looks.
  expect(await style(".pg-button", "text-decoration-line")).toBe("none");
  expect(await style(".pg-button", "color")).not.toBe(await style("p > a", "color"));
  for (const width of [1280, 360]) {
    await page.setViewportSize({ width, height: 800 });
    // Long code and a wide table scroll by themselves.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});
