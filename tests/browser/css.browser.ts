import { expect, test } from "bun:test";
import { PARTS } from "../../contract/parts";
import { cssFor } from "../../src/build/css";
import { galleryApp, libraryFiles } from "../library";
import { galleryPages, viewsOf } from "./harness";

/** Draws every gallery page with all styles, then with only those `pergola-css` keeps for it. */
const open = galleryPages();
const library = await libraryFiles();
const all = cssFor(library, ['import * as pergola from "pergola";']);

const views = await viewsOf(PARTS.map(({ slug }) => slug));
const pages = views.flatMap((view) => [1280, 390].map((width) => ({ ...view, width })));
const trimmedFor = new Map<string, Promise<string>>();
const trim = (part: string) => {
  const css = trimmedFor.get(part) ?? galleryApp(part).then((app) => cssFor(library, app));
  trimmedFor.set(part, css);
  return css;
};

test.concurrent.each(pages)(
  "$part, $state looks the same trimmed at $width",
  async ({ part, state, width }) => {
    const trimmed = await trim(part);
    const { page } = await open({ part, width, ...(state ? { state } : {}) });
    const changed = await page.evaluate(
      async ([whole = "", part = ""]) => {
        const [bundled] = document.styleSheets;
        if (bundled) bundled.disabled = true;
        const looks = async (css: string) => {
          const sheet = new CSSStyleSheet();
          sheet.replaceSync(`${css} * { animation: none !important; }`);
          document.adoptedStyleSheets = [sheet];
          // Parts that measure themselves answer a frame later.
          await new Promise((resolve) => setTimeout(resolve, 50));
          return [...document.querySelectorAll("*")].map((element) =>
            [undefined, "::before", "::after"]
              .map((pseudo) => {
                const style = getComputedStyle(element, pseudo);
                if (pseudo && style.content === "none") return "";
                return [...style].map((name) => `${name}:${style.getPropertyValue(name)}`).join();
              })
              .join(),
          );
        };
        // Some demos load more by themselves. Only a page that stood still can be compared.
        for (let tries = 0; tries < 20; tries += 1) {
          const html = document.documentElement.outerHTML;
          const [before, after] = [await looks(whole), await looks(part)];
          if (document.documentElement.outerHTML !== html) continue;
          return [...document.querySelectorAll("*")]
            .filter((_, index) => before[index] !== after[index])
            .map((element) => element.outerHTML.slice(0, 100));
        }
        return ["it never stood still"];
      },
      [all, trimmed],
    );
    expect({ state, width, changed }).toEqual({ state, width, changed: [] });
    await page.close();
  },
);
