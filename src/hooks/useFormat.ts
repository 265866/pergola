import { notBuilt } from "../lib/stub";
import type { Moment } from "../lib/types";
import type { DateStyle } from "./format";

/** The helpers of format.ts with the provider's settings and clock already given. */
export interface Format {
  number: (value: number | bigint | null | undefined, digits?: number) => string;
  compact: (value: number | null | undefined) => string;
  count: (count: number, one: string, many?: string) => string;
  bytes: (bytes: number | null | undefined) => string;
  percent: (share: number | null | undefined, digits?: number) => string;
  money: (cents: number | null | undefined) => string;
  duration: (milliseconds: number | null | undefined, parts?: 1 | 2 | 3) => string;
  /** Reads the clock once. For text that keeps up with time, use `RelativeTime`. */
  age: (time: Moment | null | undefined) => string;
  date: (time: Moment | null | undefined, style: DateStyle) => string;
}

export function useFormat(): Format {
  return notBuilt("useFormat");
}
