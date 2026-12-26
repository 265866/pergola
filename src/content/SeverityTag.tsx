import type { ReactElement } from "react";
import { stub } from "../lib/stub";
import type { Tone } from "../lib/types";

/**
 * How urgent something is. The first four are for work that waits for a person. The rest are for
 * events in a log.
 */
export type Severity =
  | "blocking"
  | "at-risk"
  | "overdue"
  | "waiting"
  | "critical"
  | "warning"
  | "info"
  | "recovered"
  | "ok";

/** The one place that turns a severity into a color. Waiting is neutral: it needs a decision. */
export const SEVERITY_TONE: Readonly<Record<Severity, Tone>> = {
  blocking: "danger",
  "at-risk": "warning",
  overdue: "warning",
  waiting: "info",
  critical: "danger",
  warning: "warning",
  info: "info",
  recovered: "ok",
  ok: "ok",
};

export interface SeverityTagProps {
  severity: Severity;
  /** Replaces the word. */
  label?: string | undefined;
}

/** A small word that says how urgent an item is. */
export function SeverityTag(props: SeverityTagProps): ReactElement {
  return stub("SeverityTag", props, true);
}
