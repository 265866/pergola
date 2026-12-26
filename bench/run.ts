import { parseArgs } from "node:util";
import { choose, countOf, machine, version } from "./lib/args";
import { flag, show, table } from "./lib/print";
import { openStage } from "./lib/stage";
import { toRows } from "./lib/stats";
import type { Part, Sample } from "./lib/types";

const HELP = `Measures one checkout of Pergola.

  bun bench/run.ts --checkout <path> [--only bytes,load] [--rounds 5] [--out file.json]

  --checkout  The folder of a checkout with its dependencies installed. Defaults to this one.
  --only      Some of: bytes, load, interact, refresh, hour, engine.
  --rounds    How many times each part runs. By default as many as its times need.
  --entries   A folder whose files replace the harness's own pages in bench/apps, for a change that
              an app has to take part in. The result names the files that were replaced.
  --out       Where the JSON goes. Defaults to .artifacts/bench/<commit>.json.`;

const { values: args } = parseArgs({
  options: {
    checkout: { type: "string", default: `${import.meta.dir}/..` },
    only: { type: "string" },
    rounds: { type: "string" },
    entries: { type: "string" },
    out: { type: "string" },
    help: { type: "boolean", short: "h" },
  },
});
if (args.help) {
  console.log(HELP);
  process.exit(0);
}

const chosen = choose(args.only);
const wanted = countOf(args.rounds);
const started = performance.now();
const before = await machine();
const stage = await openStage(args.checkout, args.entries);
const parts: Record<string, unknown> = {};
let broken = false;

async function measure(part: Part): Promise<void> {
  const from = performance.now();
  const session = await part.open(stage);
  const samples: Sample[] = [];
  try {
    for (let round = 0; round < (wanted ?? part.rounds); round += 1) {
      samples.push(await session.sample(round));
    }
    const rows = toRows(samples);
    broken ||= rows.some((row) => row.exact && !row.repeats);
    parts[part.name] = { rows, details: await session.details?.() };
    const seconds = ((performance.now() - from) / 1000).toFixed(0);
    console.log(`\n--- ${part.name}: ${samples.length} rounds in ${seconds}s`);
    console.log(
      rows.length === 0
        ? `Not measured. Not built: ${stage.notBuilt.join(", ")}`
        : table(rows.map((row) => [row.name, show(row.summary, row), flag(row)])),
    );
  } finally {
    await session.close();
  }
}

try {
  console.log(`${stage.commit}, harness ${await version()}, load ${before.load}`);
  await Promise.all(chosen.filter(({ quiet }) => quiet).map(({ part }) => measure(part)));
  for (const { part } of chosen.filter(({ quiet }) => !quiet)) await measure(part);
  const out = args.out ?? `.artifacts/bench/${stage.commit.replaceAll(" ", "-")}.json`;
  const result = {
    commit: stage.commit,
    harness: await version(),
    replaced: stage.replaced,
    notBuilt: stage.notBuilt,
    machine: { before, after: await machine() },
    parts,
  };
  await Bun.write(out, `${JSON.stringify(result, null, 2)}\n`);
  console.log(`\n${((performance.now() - started) / 1000).toFixed(0)}s. Written to ${out}`);
  if (stage.replaced.length > 0) console.log(`Pages replaced: ${stage.replaced.join(", ")}`);
  if (broken)
    console.error("A count did not repeat, so it is no evidence. See the rows marked above.");
} finally {
  await stage.close();
}
process.exit(broken ? 1 : 0);
