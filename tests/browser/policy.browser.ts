import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { isBuilt, PARTS } from "../../contract/parts";
import { galleryPages, viewsOf } from "./harness";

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

const pages = (await viewsOf(built)).flatMap((view) =>
  (["dark", "light"] as const).flatMap((mode) =>
    [1280, 390].map((width) => ({ ...view, mode, width })),
  ),
);

test.concurrent.each(pages)(
  "$part, $state, $mode at $width",
  async ({ part, state, mode, width }) => {
    const { page, problems } = await open({
      part,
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
  },
);

test("every part has a page here", () => {
  expect(new Set(pages.map(({ part }) => part))).toEqual(new Set(built));
  expect(built.length).toBe(PARTS.length);
});
