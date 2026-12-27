import type { BuildConfig } from "bun";

/** What can be written as JSON, which leaves out plugins. */
type Options = Pick<
  BuildConfig,
  "target" | "format" | "minify" | "define" | "splitting" | "conditions" | "root"
> & { entrypoints: string[]; files?: Record<string, string> };

/**
 * `Bun.build` for a unit test, in a process of its own.
 *
 * `bun test` with anything but a path that starts with "./" looks through the whole project for tests first. Bun 1.3
 * then no longer finds some files from within that process: `../data` from `gallery/parts`, and at times the
 * library's own `./src/index`. A file that was loaded before is found, so it depended on which test came first, and
 * that on the order in which a disk lists them.
 * Gives the text of each file that it made.
 */
export async function bundle(options: Options): Promise<string[]> {
  const child = Bun.spawn([process.execPath, import.meta.path], {
    stdin: Buffer.from(JSON.stringify(options)),
    stdout: "pipe",
    stderr: "pipe",
  });
  const [out, error] = await Promise.all([
    Bun.readableStreamToText(child.stdout),
    Bun.readableStreamToText(child.stderr),
  ]);
  if ((await child.exited) !== 0) throw new Error(`The build failed\n${error}`);
  return JSON.parse(out);
}

if (import.meta.main) {
  const { outputs } = await Bun.build(await Bun.stdin.json());
  const made = await Promise.all(outputs.map((output) => output.text()));
  await Bun.write(Bun.stdout, JSON.stringify(made));
}
