import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { isBuilt, PARTS } from "../../contract/parts";
import { galleryPages } from "./harness";

/**
 * Opens every state of every built part under `style-src 'self'`. Nothing may break the policy, log
 * a React warning, ask for anything outside, or fail an accessibility rule.
 */
const open = galleryPages();
const axe = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

interface Violation {
  id: string;
  nodes: { target: string[]; failureSummary?: string }[];
}

/** Rules about a whole page. A list of parts is not one, and a state with its own page is. */
const PAGE_RULES = ["region", "page-has-heading-one", "landmark-one-main", "landmark-unique"];

const built = (await Promise.all(PARTS.map(async (part) => ((await isBuilt(part)) ? part : null))))
  .filter((part) => part !== null)
  .map((part) => part.slug);

test.concurrent.each(built)("%s", async (slug) => {
  const { default: gallery } = await import(`../../gallery/parts/${slug}.tsx`);
  const states: { name: string; solo?: boolean }[] = gallery.states;
  const views = [
    ...(states.some((state) => !state.solo) ? [undefined] : []),
    ...states.filter((state) => state.solo).map((state) => state.name),
  ];
  for (const state of views) {
    for (const mode of ["dark", "light"] as const) {
      for (const width of [1280, 390]) {
        const { page, problems } = await open({
          part: slug,
          mode,
          width,
          ...(state === undefined ? {} : { state }),
        });
        await page.evaluate(axe);
        const violations = await page.evaluate(
          async (list) => {
            const { axe } = window as unknown as {
              axe: {
                run: (root: Document, options: object) => Promise<{ violations: Violation[] }>;
              };
            };
            const rules = Object.fromEntries(list.map((rule) => [rule, { enabled: false }]));
            const { violations } = await axe.run(document, { rules });
            // A menu opens in the page's body, outside every landmark, and is announced by its role.
            const inMenu = ([target = ""]: string[]) =>
              document.querySelector(target)?.closest('[role="menu"]') != null;
            return violations
              .map(({ id, nodes }) => ({
                id,
                nodes: id === "region" ? nodes.filter((node) => !inMenu(node.target)) : nodes,
              }))
              .filter(({ nodes }) => nodes.length > 0);
          },
          state === undefined ? PAGE_RULES : [],
        );
        const found = violations.map(
          ({ id, nodes }) => `${id}: ${nodes[0]?.target.join(" ")} ${nodes[0]?.failureSummary}`,
        );
        expect({ state, mode, width, problems, found }).toEqual({
          state,
          mode,
          width,
          problems: [],
          found: [],
        });
        await page.close();
      }
    }
  }
});
