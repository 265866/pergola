import type { Stage } from "./stage";

export interface Metric {
  value: number;
  /** "n" is a count. */
  unit: "B" | "KB" | "ms" | "n" | "";
  /** Must be the same in every run of the same code. A difference is then real by itself. */
  exact: boolean;
  /** How far two equal exact numbers may be apart, as a share. Only for counts that frames can touch. */
  slack?: number | undefined;
  /** What took most of the time, from the browser's own totals. */
  limiter?: string | undefined;
}

export type Sample = Record<string, Metric>;

/** One part of the harness, ready to measure one checkout. */
export interface Session {
  /** Measures once. Counts are taken only in the first two rounds, to prove that they repeat. */
  sample(round: number): Promise<Sample>;
  /** Lists that explain the numbers, such as the largest modules. Not compared. */
  details?(): Promise<unknown>;
  close(): Promise<void>;
}

export interface Part {
  name: string;
  /** Rounds a time needs. A part of only counts needs two. */
  rounds: number;
  open(stage: Stage): Promise<Session>;
}

export const exact = (value: number, unit: Metric["unit"] = "n"): Metric => ({
  value,
  unit,
  exact: true,
});
/**
 * Function calls. A frame that lands elsewhere adds a handful to tens of thousands, so 0.2% is no news.
 */
export const calls = (value: number): Metric => ({ value, unit: "n", exact: true, slack: 0.002 });
export const about = (value: number, unit: Metric["unit"], limiter?: string): Metric => ({
  value,
  unit,
  exact: false,
  limiter,
});
