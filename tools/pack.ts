import { join } from "node:path";

export const ROOT = join(import.meta.dir, "..");

export async function run(command: string[], cwd: string, env: Record<string, string> = {}) {
  const child = Bun.spawn(command, {
    cwd,
    env: { ...process.env, ...env },
    stdout: "pipe",
    stderr: "pipe",
  });
  const [out, error] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ]);
  if ((await child.exited) !== 0) {
    throw new Error(`${command.join(" ")} failed in ${cwd}\n${out}\n${error}`);
  }
  return { out: out.trim(), error: error.trim() };
}

/** Makes the archive GitHub would, from the files as they are now, committed or not. */
export async function pack(work: string): Promise<string> {
  const env = { GIT_INDEX_FILE: join(work, "index") };
  await run(["git", "add", "--all"], ROOT, env);
  const { out: tree } = await run(["git", "write-tree"], ROOT, env);
  const file = join(work, "pergola.tgz");
  await run(["git", "archive", "--format=tgz", "--prefix=pergola/", "-o", file, tree], ROOT);
  return file;
}
