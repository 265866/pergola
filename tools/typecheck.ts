import { join } from "node:path";

/** Checks the repository and three stand-in apps, each with TypeScript 7 and with TypeScript 6. */
const ROOT = join(import.meta.dir, "..");
const PROJECTS = [
  ".",
  "tests/fixtures/consumers/strict",
  "tests/fixtures/consumers/composite",
  "tests/fixtures/consumers/es2020",
];
const COMPILERS = { "TypeScript 7": "typescript", "TypeScript 6": "typescript-6" };

const runs = PROJECTS.flatMap((project) =>
  Object.entries(COMPILERS).map(async ([name, folder]) => {
    const compiler = join(ROOT, "node_modules", folder, "bin/tsc");
    const process = Bun.spawn([compiler, "-p", project, "--noEmit"], {
      cwd: ROOT,
      stdout: "pipe",
      stderr: "pipe",
    });
    const output =
      (await new Response(process.stdout).text()) + (await new Response(process.stderr).text());
    const passed = (await process.exited) === 0;
    console.log(`${passed ? "ok  " : "FAIL"} ${project} with ${name}`);
    if (!passed) console.error(output);
    return passed;
  }),
);
if ((await Promise.all(runs)).includes(false)) process.exit(1);
