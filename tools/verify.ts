import { join } from "node:path";

/** Runs every check at once, prints each one's output when it ends, and fails if any did. */
const ROOT = join(import.meta.dir, "..");
const CHECKS = [
  "lint",
  "typecheck",
  "check:css",
  "check:source",
  "static --check",
  "test",
  "check:package",
  "test:browser",
  "screenshots",
  "stubs",
];

const started = performance.now();
const results = await Promise.all(
  CHECKS.map(async (check) => {
    const begun = performance.now();
    const child = Bun.spawn([process.execPath, "run", ...check.split(" ")], {
      cwd: ROOT,
      env: { ...process.env, FORCE_COLOR: "0" },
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
  }),
);

const failed = results.filter(({ passed }) => !passed).map(({ check }) => check);
const total = ((performance.now() - started) / 1000).toFixed(1);
console.log(
  failed.length === 0
    ? `\nAll ${results.length} checks passed in ${total}s.`
    : `\nFailed: ${failed.join(", ")}`,
);
process.exit(failed.length === 0 ? 0 : 1);
