import type { Metric, Sample } from "./types";

export interface Summary {
  median: number;
  low: number;
  high: number;
  runs: number;
}

export interface Row {
  name: string;
  unit: Metric["unit"];
  exact: boolean;
  /** Whether every run of an exact number gave the same one. */
  repeats: boolean;
  slack: number;
  limiter: string | undefined;
  summary: Summary;
  values: number[];
}

export function summarize(values: readonly number[]): Summary {
  const sorted = [...values].sort((a, b) => a - b);
  const half = sorted.length >> 1;
  const upper = sorted[half] ?? 0;
  const median = sorted.length % 2 ? upper : ((sorted[half - 1] ?? 0) + upper) / 2;
  return { median, low: sorted[0] ?? 0, high: sorted.at(-1) ?? 0, runs: sorted.length };
}

const near = (a: number, b: number, slack = 0) => Math.abs(a - b) <= slack * Math.max(a, b);

/** Puts the rounds of one side together, a row for each number. */
export function toRows(samples: readonly Sample[]): Row[] {
  const names = new Set(samples.flatMap((sample) => Object.keys(sample)));
  return [...names].map((name) => {
    const found = samples.map((sample) => sample[name]).filter((metric) => metric !== undefined);
    const values = found.map(({ value }) => value);
    const last = found.at(-1);
    return {
      name,
      unit: last?.unit ?? "",
      exact: last?.exact ?? false,
      repeats: values.every((value) => near(value, values[0] ?? value, last?.slack)),
      slack: last?.slack ?? 0,
      limiter: last?.limiter,
      summary: summarize(values),
      values,
    };
  });
}

/**
 * The chance of ranks at least this uneven when both sides are the same: the exact two-sided
 * Mann-Whitney test, with ties counted as half.
 */
export function rankSum(a: readonly number[], b: readonly number[]): number {
  const wins = a.flatMap((x) => b.map((y) => (x > y ? 1 : x === y ? 0.5 : 0) as number));
  const score = wins.reduce((sum, one) => sum + one, 0);
  const far = Math.max(score, a.length * b.length - score);
  // ways[i][s]: how many orders of i from a and all of b so far give a score of s.
  let ways = Array.from({ length: a.length + 1 }, () => [1]);
  for (let j = 1; j <= b.length; j += 1) {
    const next: number[][] = [[1]];
    for (let i = 1; i <= a.length; i += 1) {
      const row = Array.from({ length: i * j + 1 }, () => 0);
      ways[i]?.forEach((count, s) => {
        row[s + i] = (row[s + i] ?? 0) + count;
      });
      next[i - 1]?.forEach((count, s) => {
        row[s] = (row[s] ?? 0) + count;
      });
      next.push(row);
    }
    ways = next;
  }
  const orders = ways[a.length] ?? [];
  const all = orders.reduce((sum, count) => sum + count, 0);
  const tail = orders.reduce((sum, count, s) => (s >= far ? sum + count : sum), 0);
  return Math.min(1, (2 * tail) / all);
}

export type Verdict =
  | "less"
  | "more"
  | "same"
  | "no measurable difference"
  | "ballpark only"
  | "inconclusive: does not repeat"
  | "inconclusive: only one side has it";

/** The smallest share a time can move by and be news. Identical copies differ by up to 1.2%. */
const FLOOR = 0.02;

/** What B is against A, by the benchmark checklist. For every number here, less is better. */
export function judge(a: Row | undefined, b: Row | undefined): Verdict {
  if (!a || !b) return "inconclusive: only one side has it";
  const gap = b.summary.median - a.summary.median;
  const side = gap < 0 ? "less" : "more";
  if (a.exact) {
    if (!a.repeats || !b.repeats) return "inconclusive: does not repeat";
    return near(a.summary.median, b.summary.median, a.slack) ? "same" : side;
  }
  if (Math.min(a.values.length, b.values.length) < 5) return "ballpark only";
  const spreads = [a.summary.high - a.summary.low, b.summary.high - b.summary.low];
  const size = Math.abs(gap);
  if (size < FLOOR * a.summary.median) return "no measurable difference";
  if (size === 0 || size < Math.min(...spreads)) return "no measurable difference";
  if (size > Math.max(...spreads)) return side;
  return rankSum(a.values, b.values) < 0.01 ? side : "no measurable difference";
}
