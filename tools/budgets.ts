import { join } from "node:path";
import { type Counts, count } from "./count";

/**
 * Holds the library to what it costs a page: bytes with brotli, and what a refresh, an hour and an
 * opened menu make a page do. Never a time, which says more about the machine. `bun run count` prints
 * the numbers.
 */

/** Script and styles of a page that is built with Bun and with Vite. A build may be 1% larger. */
const BYTES = {
  button: { bun: 59_978, vite: 60_953, trimmed: 2_772 },
  frame: { bun: 74_510, vite: 73_549, trimmed: 7_796 },
  overview: { bun: 87_705, vite: 86_263, trimmed: 13_815 },
  form: { bun: 79_977, vite: 78_640, trimmed: 9_395 },
  everything: { bun: 109_914, vite: 107_663, trimmed: 18_775 },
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
  menu: { rendered: 19, commits: 1, domWrites: 9, styles: 5, layouts: 3, calls: 4_234 },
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

/** What is over its budget, or was not counted at all. */
export function overBudget(counts: Counts, limits = budgets()): string[] {
  return Object.entries(limits).flatMap(([name, most]) => {
    const now = counts[name];
    if (now === undefined) return [`${name} was not counted. At most ${most}`];
    return now > most ? [`${name} is ${now}. At most ${most}`] : [];
  });
}

if (import.meta.main) {
  const checkout = process.argv[2] ?? join(import.meta.dir, "..");
  const problems = overBudget(await count(checkout, { presses: false }));
  if (problems.length > 0) {
    console.error(problems.join("\n"));
    process.exit(1);
  }
  console.log(`${Object.keys(budgets()).length} budgets: none is exceeded.`);
}
