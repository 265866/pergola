import { availableParallelism } from "node:os";
import { join } from "node:path";

/**
 * Runs every check at once, prints each one's output when it ends, and fails if any did. Each file of
 * browser tests is a check of its own, because one after another they take longer than all the rest.
 * A small machine, such as GitHub's, takes a few at a time, or the tests that measure time wait for the rest.
 */
const ROOT = join(import.meta.dir, "..");
const CHECKS = [
  "lint",
  "typecheck",
  "check:css",
  "check:source",
  "static --check",
  "test",
  "check:package",
  "check:starters",
  "check:docs",
  "screenshots",
  "stubs",
];
const CORES = availableParallelism();
/** Browsers for the tests at one time. More of them only wait for each other. */
const BROWSERS = 4;

async function run(check: string, command: string[], extra: Record<string, string> = {}) {
  const begun = performance.now();
  const child = Bun.spawn([process.execPath, ...command], {
    cwd: ROOT,
    env: { ...process.env, FORCE_COLOR: "0", ...extra },
    stdout: "pipe",
    stderr: "pipe",
  });
  const [out, error] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ]);
  const passed = (await child.exited) === 0;
  const seconds = ((performance.now() - begun) / 1000).toFixed(1);
  console.log(`\n--- ${check}: ${passed ? "passed" : "FAILED"} in ${seconds}s`);
  const lines = `${out}${error}`.trim().split("\n");
  console.log((passed ? lines.slice(-4) : lines).join("\n"));
  return { check, passed };
}

const tests = [...new Bun.Glob("tests/browser/*.browser.ts").scanSync(ROOT)];
/** The longest first, so none is left for the end. The policy tests open twenty pages at a time. */
const weight = (file: string) =>
  file.includes("policy") ? Number.POSITIVE_INFINITY : Bun.file(join(ROOT, file)).size;
tests.sort((a, b) => weight(b) - weight(a));

type Job = () => ReturnType<typeof run>;
const checkJobs = CHECKS.map(
  (check): Job =>
    () =>
      run(check, ["run", ...check.split(" ")]),
);
const testJobs = tests.map((file): Job => {
  // Bun takes twenty tests of a file at once, each with a page of its own.
  const pages = String(Math.min(20, CORES));
  const command = ["test", "--timeout", "30000", "--max-concurrency", pages, `./${file}`];
  return () => run(file, command, { PERGOLA_BROWSER: "1" });
});

/** Runs the jobs in their order, so many at a time. */
async function runAll(jobs: Job[], atOnce: number) {
  const queue = [...jobs];
  const done: Awaited<ReturnType<Job>>[] = [];
  const work = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) done.push(await job());
  };
  await Promise.all(Array.from({ length: atOnce }, work));
  return done;
}

const started = performance.now();
const together =
  CORES < 16
    ? [await runAll([...checkJobs, ...testJobs], Math.max(1, Math.floor(CORES / 2)))]
    : await Promise.all([runAll(checkJobs, checkJobs.length), runAll(testJobs, BROWSERS)]);
// After the rest, because popups wait for real focus and real time, which a crowded machine delays.
const last = await Promise.all([
  run("test:popups", ["run", "test:popups", "--jobs", String(Math.min(6, CORES))]),
  run("check:budgets", ["run", "check:budgets"]),
]);
const results = [...together.flat(), ...last];

const failed = results.filter(({ passed }) => !passed).map(({ check }) => check);
const total = ((performance.now() - started) / 1000).toFixed(1);
console.log(
  failed.length === 0
    ? `\nAll ${results.length} checks passed in ${total}s.`
    : `\nFailed: ${failed.join(", ")}`,
);
process.exit(failed.length === 0 ? 0 : 1);
