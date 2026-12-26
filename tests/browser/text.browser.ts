import { expect, test } from "bun:test";
import { PNG } from "pngjs";
import { galleryPages } from "./harness";

/** As a person's browser starts, with the hinting that the other tests turn off. */
const open = galleryPages([]);

test("the space between words is as wide as the font says, at every size", async () => {
  const { page } = await open({ part: "Button" });
  const spaces = await page.evaluate(async () => {
    const add = (tag: string, className: string, size: string, weight: string) => {
      const box = document.createElement(tag);
      box.className = className;
      box.style.cssText = `font-size:${size};font-weight:${weight};white-space:pre`;
      box.textContent = "Account flow";
      document.body.append(box);
      return box;
    };
    const spaceIn = (box: Element) => {
      const range = document.createRange();
      if (box.firstChild) range.setStart(box.firstChild, 7);
      if (box.firstChild) range.setEnd(box.firstChild, 8);
      return range.getBoundingClientRect().width;
    };
    await Promise.all(
      ["Inter", "JetBrains Mono"].map((name) => document.fonts.load(`13px "${name} Variable"`)),
    );
    const all = [];
    for (const [tag, className] of [
      ["p", ""],
      ["button", "pg-button"],
      ["code", "pg-code"],
    ] as const) {
      for (const weight of ["400", "600"]) {
        // So large that rounding does not count.
        const share = spaceIn(add(tag, className, "2000px", weight)) / 2000;
        for (const size of [11, 12, 13, 14]) {
          const space = spaceIn(add(tag, className, `${size}px`, weight));
          all.push({ what: `${tag} ${size}px ${weight}`, off: Math.abs(space - share * size) });
        }
      }
    }
    return all;
  });
  expect(spaces).toHaveLength(24);
  expect(spaces.filter(({ off }) => off > 0.05)).toEqual([]);
});

test("a label sits in the middle of its button", async () => {
  const { page } = await open({ part: "Button", mode: "light" });
  const button = page.locator('.pg-button[data-variant="secondary"][data-size="md"]').first();
  await button.evaluate((element) => {
    const label = element.querySelector(".pg-button-label");
    if (label) label.textContent = "HEH";
  });
  const { width, height, data } = PNG.sync.read(await button.screenshot());
  // The rows of the picture with something dark in them, away from the border.
  const rows = Array.from({ length: height - 6 }, (_, row) => row + 3).filter((row) =>
    Array.from({ length: width - 12 }, (_, x) => data[(row * width + x + 6) * 4] ?? 255).some(
      (red) => red < 128,
    ),
  );
  const [above, below] = [rows[0] ?? 0, height - 1 - (rows.at(-1) ?? 0)];
  expect(rows.length).toBeGreaterThan(5);
  expect(above).toBe(below);
});
