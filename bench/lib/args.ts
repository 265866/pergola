import { bytes } from "../parts/bytes";
import { engine } from "../parts/engine";
import { hour } from "../parts/hour";
import { interact } from "../parts/interact";
import { load } from "../parts/load";
import { refresh } from "../parts/refresh";
import type { Part } from "./types";

/** `quiet` parts only count, so they may run beside each other. The rest are timed and run alone. */
export const PARTS: readonly { part: Part; quiet: boolean }[] = [
  { part: bytes, quiet: true },
  { part: hour, quiet: true },
  { part: load, quiet: false },
  { part: interact, quiet: false },
  { part: refresh, quiet: false },
  { part: engine, quiet: false },
];

export function choose(only: string | undefined) {
  if (!only) return PARTS;
  const names = only.split(",");
  const unknown = names.filter((name) => !PARTS.some(({ part }) => part.name === name));
  if (unknown.length > 0) {
    const all = PARTS.map(({ part }) => part.name).join(", ");
    throw new Error(`No part named ${unknown.join(", ")}. There are ${all}.`);
  }
  return PARTS.filter(({ part }) => names.includes(part.name));
}

export function countOf(value: string | undefined): number | undefined {
  if (value === undefined) return undefined;
  const count = Number(value);
  if (!Number.isInteger(count) || count < 1) throw new Error(`${value} is not a number of rounds`);
  return count;
}

/** Changes when the harness does. Results of two versions are not comparable. */
export async function version(): Promise<string> {
  const root = `${import.meta.dir}/..`;
  const files = await Array.fromAsync(
    new Bun.Glob("{apps,lib,parts}/**/*.{ts,tsx,css}").scan(root),
  );
  const hasher = new Bun.CryptoHasher("sha256");
  for (const file of files.filter((name) => !name.endsWith(".test.ts")).sort()) {
    hasher.update(file).update(await Bun.file(`${root}/${file}`).text());
  }
  return hasher.digest("hex").slice(0, 12);
}

export async function machine() {
  const load = (
    await Bun.file("/proc/loadavg")
      .text()
      .catch(() => "unknown")
  ).split(" ");
  return {
    cores: navigator.hardwareConcurrency,
    load: load.slice(0, 3).join(" "),
    bun: Bun.version,
  };
}
