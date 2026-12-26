import { parseArgs } from "node:util";
import { choose, countOf, machine, version } from "./lib/args";
import { change, isNews, show, table } from "./lib/print";
import { openStage } from "./lib/stage";
import { judge, type Row, toRows } from "./lib/stats";
import type { Part, Sample } from "./lib/types";

const HELP = `Measures two checkouts in turn, A then B, and says what changed.

  bun bench/compare.ts --a <path> --b <path> [--only refresh] [--rounds 7] [--all] [--out file.json]

  --only       Some of: bytes, load, interact, refresh, hour, engine.
  --rounds     Rounds for each side. A time needs at least 5 for a verdict.
  --entries-a, --entries-b
               Folders whose files replace the harness's own pages for one side.
  --all        Prints the numbers that did not change too.
  --out        Writes everything as JSON.

"less" and "more" say what B is against A, and less is better for every number. A count is
"less" or "more" by any amount, because it repeats exactly. A time is only when the gap is
larger than both ranges, or, between the two, when a rank-sum test gives p < 0.01. Less than 2% is no news.`;

const { values: args } = parseArgs({
  options: {
    a: { type: "string" },
    b: { type: "string" },
    only: { type: "string" },
    rounds: { type: "string" },
    "entries-a": { type: "string" },
    "entries-b": { type: "string" },
    all: { type: "boolean", default: false },
    out: { type: "string" },
    help: { type: "boolean", short: "h" },
  },
});
if (args.help || !args.a || !args.b) {
  console.log(HELP);
  process.exit(args.help ? 0 : 2);
}

const chosen = choose(args.only);
const wanted = countOf(args.rounds);
const before = await machine();
const [a, b] = await Promise.all([
  openStage(args.a, args["entries-a"]),
  openStage(args.b, args["entries-b"]),
]);
const parts: Record<string, unknown> = {};

async function compare(part: Part): Promise<void> {
  const [first, second] = await Promise.all([part.open(a), part.open(b)]);
  const [ofA, ofB]: [Sample[], Sample[]] = [[], []];
  try {
    const rounds = wanted ?? Math.max(part.rounds, part.name === "bytes" ? 2 : 7);
    for (let round = 0; round < rounds; round += 1) {
      ofA.push(await first.sample(round));
      ofB.push(await second.sample(round));
    }
    const [rowsA, rowsB] = [toRows(ofA), toRows(ofB)];
    const names = [...new Set([...rowsA, ...rowsB].map(({ name }) => name))];
    const find = (rows: Row[], name: string) => rows.find((row) => row.name === name);
    const results = names.map((name) => {
      const [left, right] = [find(rowsA, name), find(rowsB, name)];
      return { name, a: left, b: right, verdict: judge(left, right) };
    });
    parts[part.name] = {
      results,
      detailsA: await first.details?.(),
      detailsB: await second.details?.(),
    };
    const news = results.filter(({ verdict }) => args.all || isNews(verdict));
    console.log(`\n--- ${part.name}: ${rounds} rounds a side, ${results.length} numbers`);
    console.log(
      news.length === 0
        ? "No measurable difference in any of them."
        : table([
            ["", "A", "B", "change", "B is", "limited by"],
            ...news.map(({ name, a: left, b: right, verdict }) => [
              name,
              left ? show(left.summary, left) : "-",
              right ? show(right.summary, right) : "-",
              left && right ? change(left, right) : "",
              verdict,
              right?.limiter ?? "",
            ]),
          ]),
    );
  } finally {
    await Promise.all([first.close(), second.close()]);
  }
}

try {
  console.log(`A ${a.commit}, B ${b.commit}, harness ${await version()}, load ${before.load}`);
  await Promise.all(chosen.filter(({ quiet }) => quiet).map(({ part }) => compare(part)));
  for (const { part } of chosen.filter(({ quiet }) => !quiet)) await compare(part);
  if (args.out) {
    const sides = [a, b].map(({ commit, replaced, notBuilt }) => ({ commit, replaced, notBuilt }));
    const about = { machine: { before, after: await machine() }, harness: await version(), sides };
    await Bun.write(args.out, `${JSON.stringify({ ...about, parts }, null, 2)}\n`);
    console.log(`\nWritten to ${args.out}`);
  }
} finally {
  await Promise.all([a.close(), b.close()]);
}
process.exit(0);
