import { join } from "node:path";
import { type Counts, count } from "./count";

/**
 * Holds the library to what it costs a page: bytes with brotli, and what a refresh, an hour and an
 * opened menu make a page do. Never a time, which says more about the machine. `bun run count` prints
 * the numbers.
 */

/**
 * Script and styles of a page that is built with Bun and with Vite. A build may be 1% larger.
 *
 * The scripts of `overview` and `everything` grew by about 1,000 and 1,300 bytes before 0.1.0. An open popup
 * now follows a control that moves, hands focus back to one that is there, and leaves the page alone where
 * it scrolls by its body. A poll decides which of several answers is the newest, across tabs too.
 */
const BYTES = {
  button: { bun: 59_978, vite: 60_953, trimmed: 2_772 },
  frame: { bun: 74_510, vite: 73_549, trimmed: 7_796 },
  overview: { bun: 88_767, vite: 87_227, trimmed: 13_815 },
  form: { bun: 79_977, vite: 78_640, trimmed: 9_395 },
  everything: { bun: 111_169, vite: 108_964, trimmed: 18_775 },
} as const;
/** `styles.css`, which is the same for every page. */
const STYLES = { bun: 18_828, vite: 18_036 } as const;

/**
 * The same in every run. `calls` counts the script functions that ran. A frame that lands elsewhere adds
 * a few, so it may be half a percent more.
 */
const WORK: Record<string, Record<string, number>> = {
  // 500 rows, read again.
  "same-500": { rendered: 66, commits: 2, domWrites: 10, styles: 1, layouts: 0, calls: 25_969 },
  "one-changed-500": {
    rendered: 69,
    commits: 2,
    domWrites: 16,
    styles: 1,
    layouts: 1,
    calls: 38_538,
  },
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
