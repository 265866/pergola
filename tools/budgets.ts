import { join } from "node:path";
import { type Counts, count } from "./count";

/**
 * Holds the library to what it costs a page: bytes with brotli, and what a start, a refresh, an hour and an
 * opened menu make a page do. Never a time, which says more about the machine. `bun run count` prints
 * the numbers.
 */

/**
 * Script and styles that a page starts with, built with Bun and with Vite. Each app has another page that is fetched
 * when it is opened. A build may be 1% larger.
 *
 * In 0.1.3 the menu of a page's actions is fetched only once there is one, and sorting cards needs no list of the
 * library's own. So `frame` and `overview` start with 3,900 to 5,000 bytes less. The other limits are what 0.1.2 has,
 * measured in the same way, and higher than they were: until then the apps had no second page, and to cut an
 * app's script in two costs Bun 2,000 to 6,000 bytes by itself.
 *
 * In 0.1.4 Bun has all parts from the start again, so its `frame` and `overview` are as large as in 0.1.2 and its others
 * smaller than in 0.1.3. `form` and `everything` are 900 to 2,100 bytes larger than in 0.1.2: 830 of them keep toasts
 * off a dialog, and the rest is what the changelog of 0.1.3 lists. Styles without `:has()` need a few attributes and
 * take 120 bytes more than those of 0.1.3.
 *
 * In 0.1.6 nothing of the toasts comes late any more. What Vite put in a file of its own was 1,100 bytes. So `form` and
 * `everything` start with 1,500 to 1,700 more there, and fetch about 500 more in all than in 0.1.5. The others with a frame
 * grew by 50 to 600: the wait for a menu that comes late ends with whatever the reader does next, and what a shell, a
 * refresh or a tooltip says is taken back where it is due.
 *
 * What was added before 0.1.0, against the first measure, and why:
 * - `frame`, 800 bytes with Bun: a popup follows its control and gives focus back to one that is there. One order of
 *   open layers decides on Escape, focus and covering. A failed refresh ends with newer data.
 * - `form`, 950: the same, and a password stays out of the page's HTML.
 * - `overview`, 2,900: the same, and one rule for which answer of a poll may show, also after a write or a sign-out
 *   and across tabs, with `set()` for what a write answered. A signed-out user's late write does nothing, a failed
 *   read after a write waits before the next, and a field gives the app what was typed before the script came.
 * - `everything`, 3,600: all of these. A held press ends with any change in its menu, a field gives the app what was
 *   typed before the script came, and a failed action keeps its item: 540 of them.
 *
 * In 0.1.2 `everything` grew by 1,280 bytes and the others by 90 to 460. The newest copy wins on the whole page, and
 * "Copied" belongs to one press. A scrolling line keeps the chosen one in view as counts come, page keys work in lists,
 * a label knows whether a control is in its field, tables take content around a cell, and the frame draws links only
 * when they change.
 */
const BYTES = {
  button: { bun: 62_665, vite: 61_790, trimmed: 2_950 },
  frame: { bun: 78_742, vite: 71_812, trimmed: 8_180 },
  overview: { bun: 94_536, vite: 85_800, trimmed: 14_373 },
  form: { bun: 87_178, vite: 82_700, trimmed: 9_850 },
  everything: { bun: 123_188, vite: 115_400, trimmed: 19_787 },
} as const;
/**
 * `styles.css`, which is the same for every page. In 0.1.2 it grew by 650 bytes, and the trimmed styles by what a page
 * uses of that: cards beside each other, what stands before and under a cell, and the room that a finger needs free
 * around each small target. In 0.1.5 it grew by 150, for the targets that were still smaller than a finger.
 */
const STYLES = { bun: 19_858, vite: 18_907 } as const;

/**
 * The same in every run. `calls` counts the script functions that ran. A frame that lands elsewhere adds
 * a few, so it may be half a percent more.
 */
const WORK: Record<string, Record<string, number>> = {
  // 500 rows, read again. About 1,000 of the calls are two for each row, which see that nothing about it is hidden
  // from a comparison, such as a getter.
  "same-500": { rendered: 66, commits: 2, domWrites: 10, styles: 1, layouts: 0, calls: 26_892 },
  "one-changed-500": {
    rendered: 69,
    commits: 2,
    domWrites: 16,
    styles: 1,
    layouts: 1,
    calls: 39_452,
  },
  // A drawn page on a phone: the script takes over, eight rows come, and then a count in the navigation.
  start: { rendered: 164, commits: 4, domWrites: 36, layouts: 2, calls: 32_319, dates: 0 },
  // A chart's library writes 600 texts to measure them. The browser may not look at the rest of the page for that. With
  // one rule such as `:root:has(.pg-dialog)` it is 602 elements or more, and with those of 0.1.3 it was 485,000.
  labels: { styles: 601, styled: 2 },
  "labels-dialog": { styles: 601, styled: 2 },
  // The same under a warning that stays. For a text that changes elsewhere, nobody looks through the page or asks where
  // something is. In 0.1.5 it was 26 times.
  "labels-toast": { styles: 601, styled: 2, reads: 0 },
  // 70 rows and a poll every 30 seconds.
  "hour-hidden": { wakeups: 0, polls: 0, rendered: 0, domWrites: 0 },
  "hour-visible": { wakeups: 3_246, polls: 120, rendered: 14_885, domWrites: 9_125 },
  // 67 more calls than at first: the popup watches where its control is, and remembers whom to give focus.
  menu: { rendered: 19, commits: 1, domWrites: 9, styles: 5, layouts: 3, calls: 4_301 },
};

/** The most that each number may be. */
export function budgets(): Counts {
  const limits: Counts = {};
  for (const [app, { bun, vite, trimmed }] of Object.entries(BYTES)) {
    for (const [name, size] of [
      ["bun.js", bun],
      ["bun.css", STYLES.bun],
      ["vite.js", vite],
      ["vite.css", STYLES.vite],
      ["trimmed.css", trimmed],
    ] as const) {
      limits[`${app}.${name}`] = Math.ceil(size * 1.01);
    }
  }
  for (const [scene, counts] of Object.entries(WORK)) {
    for (const [name, most] of Object.entries(counts)) {
      limits[`${scene}.${name}`] = name === "calls" ? Math.ceil(most * 1.005) : most;
    }
  }
  return limits;
}

/**
 * The least that a number may be. Far less means that the work did not happen, or that the library got so
 * much better that its budget should say so. The pretend clock always leaves time for the same polls, and
 * a page may well need no layout at all.
 */
function leastOf(name: string, most: number): number {
  if (name.endsWith(".polls")) return most;
  return /\.(?:styles|layouts)$/.test(name) ? 0 : Math.ceil(most / 2);
}

/** What is over its budget, was not counted at all, or is too little to be true. */
export function overBudget(counts: Counts, limits = budgets()): string[] {
  return Object.entries(limits).flatMap(([name, most]) => {
    const now = counts[name];
    if (now === undefined) return [`${name} was not counted. At most ${most}`];
    if (now > most) return [`${name} is ${now}. At most ${most}`];
    const least = leastOf(name, most);
    // Not `now < least`, which is false for what is no number.
    return now >= least ? [] : [`${name} is ${now}. At least ${least}`];
  });
}

if (import.meta.main) {
  const checkout = process.argv[2] ?? join(import.meta.dir, "..");
  const problems = overBudget(await count(checkout, { presses: false }));
  if (problems.length > 0) {
    console.error(problems.join("\n"));
    process.exit(1);
  }
  console.log(`${Object.keys(budgets()).length} budgets: all are met.`);
}
