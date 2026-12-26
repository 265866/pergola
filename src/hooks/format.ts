import { notBuilt } from "../lib/stub";
import type { Moment } from "../lib/types";

/** The forms a date or time takes in the interface. */
export type DateStyle =
  /** 3:42 PM */
  | "time"
  /** 3:42:07 PM */
  | "seconds"
  /** Jun 4, or Jun 4, 2025 in another year. */
  | "day"
  /** Jun 4, 3:42 PM */
  | "short"
  /** Wednesday, June 4, 2025 at 3:42:07 PM PDT. For `title` text. */
  | "full";

/** How an app writes numbers and times. The provider takes the same fields. */
export interface FormatSettings {
  /** A BCP 47 tag. Defaults to the browser's language. */
  locale?: string | undefined;
  /** An IANA zone, for an app that shows one zone everywhere. Defaults to the browser's. */
  timeZone?: string | undefined;
  /** A 12-hour clock or a 24-hour one. Defaults to what the locale uses. */
  hour12?: boolean | undefined;
  /** 1 kB is 1000 bytes ("decimal", the default), or 1 KB is 1024 bytes ("binary"). */
  byteUnit?: "decimal" | "binary" | undefined;
  /**
   * Writes every date and time itself, for an engine without `Intl.DateTimeFormat`. No other helper
   * uses `Intl`.
   */
  dateText?: ((time: number, style: DateStyle) => string) | undefined;
}

/** What each helper prints for a missing or unreadable value. */
export const NO_VALUE = "–";

/** `1234567` as "1,234,567". `digits` fixes the decimals. Grouping needs no `Intl`. */
export function formatNumber(
  value: number | bigint | null | undefined,
  options?: { digits?: number | undefined; settings?: FormatSettings | undefined },
): string {
  return notBuilt("formatNumber", value, options);
}

/** `1234567` as "1.2M". Under 1000 it is the whole number. */
export function formatCompact(value: number | null | undefined, settings?: FormatSettings): string {
  return notBuilt("formatCompact", value, settings);
}

/** "1 item", "2 items", "0 items". `many` defaults to `one` with an "s". */
export function formatCount(
  count: number,
  one: string,
  many?: string,
  settings?: FormatSettings,
): string {
  return notBuilt("formatCount", count, one, many, settings);
}

/** "20.8 MB". Whole bytes under one unit, then up to three digits. */
export function formatBytes(bytes: number | null | undefined, settings?: FormatSettings): string {
  return notBuilt("formatBytes", bytes, settings);
}

/**
 * A share from 0 to 1. A share that is not zero never prints "0%", and one that is not whole never
 * prints "100%": those are "<0.01%" and ">99.99%".
 */
export function formatPercent(
  share: number | null | undefined,
  options?: {
    /** Decimals. Defaults to 0 for a whole percent and 1 otherwise. */
    digits?: number | undefined;
    /** "down" for uptime, so 100% means no downtime. Defaults to "nearest". */
    rounding?: "nearest" | "down" | undefined;
    settings?: FormatSettings | undefined;
  },
): string {
  return notBuilt("formatPercent", share, options);
}

/** Whole cents as "$1,234.50", with a true minus sign. An unknown amount is a dash, never $0. */
export function formatMoney(
  cents: number | null | undefined,
  options?: {
    /** Written before the number. Defaults to "$". */
    symbol?: string | undefined;
    /** Leaves out ".00". */
    whole?: boolean | undefined;
    settings?: FormatSettings | undefined;
  },
): string {
  return notBuilt("formatMoney", cents, options);
}

/** Reads "$1,234.50" as 123450 cents. Null for anything it cannot read, never zero. */
export function parseMoney(text: string): number | null {
  return notBuilt("parseMoney", text);
}

/** A length of time in milliseconds as "6d 9h", "3m 28s" or "450 ms". */
export function formatDuration(
  milliseconds: number | null | undefined,
  options?: {
    /** How many units to show. Defaults to 2. */
    parts?: 1 | 2 | 3 | undefined;
    /** "short" is "3m 28s". "long" is "3 minutes 28 seconds". Defaults to "short". */
    style?: "short" | "long" | undefined;
  },
): string {
  return notBuilt("formatDuration", milliseconds, options);
}

/**
 * A moment beside now: "just now", "8 s ago", "5 h ago", "in 40 min". "bare" leaves out "ago" and
 * "in". A moment up to two seconds ahead counts as now, because clocks disagree.
 */
export function formatAge(
  time: Moment | null | undefined,
  now: number,
  style?: "long" | "bare",
): string {
  return notBuilt("formatAge", time, now, style);
}

/**
 * Ages for a list. When two neighbors would read the same, each gains its clock time, so rows stay
 * apart: "2 min ago, 3:42 PM".
 */
export function formatAges(
  times: readonly (Moment | null | undefined)[],
  now: number,
  settings?: FormatSettings,
): string[] {
  return notBuilt("formatAges", times, now, settings);
}

/** A date or time in one of the {@link DateStyle} forms. `now` decides whether the year shows. */
export function formatDate(
  time: Moment | null | undefined,
  style: DateStyle,
  options?: { now?: number | undefined; settings?: FormatSettings | undefined },
): string {
  return notBuilt("formatDate", time, style, options);
}

/** A date without a time, such as "2026-06-04", which never moves with the zone. */
export function formatLocalDay(
  day: string,
  options?: { now?: number | undefined; settings?: FormatSettings | undefined },
): string {
  return notBuilt("formatLocalDay", day, options);
}

/** The local day a moment falls on, as "2026-06-04", for grouping. */
export function dayKey(time: Moment, settings?: FormatSettings): string {
  return notBuilt("dayKey", time, settings);
}

/** "last_checked_at" as "last checked at". */
export function formatWords(name: string): string {
  return notBuilt("formatWords", name);
}

/** Milliseconds since 1970, or null for a missing or unreadable moment. */
export function toTime(time: Moment | null | undefined): number | null {
  return notBuilt("toTime", time);
}
