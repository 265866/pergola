import type { ReactElement, ReactNode } from "react";
import { stub } from "../lib/stub";
import type { Tone } from "../lib/types";

export interface ProgressProps {
  /** From 0 to `max`. Null means it is running and nobody knows how far. */
  value: number | null;
  /** Defaults to 1. */
  max?: number | undefined;
  /** What is progressing. */
  label: string;
  /** Written at the end, such as "3 of 8". Defaults to the percent for a screen reader only. */
  valueText?: string | undefined;
  /** 2, 4 or 8px. Defaults to "md". */
  size?: "sm" | "md" | "lg" | undefined;
}

/** How far a job has come. For how full something is, use `Meter`. */
export function Progress(props: ProgressProps): ReactElement {
  return stub("Progress", props);
}

export interface MeterPart {
  id: string;
  /** What this part is, for the legend. */
  label: string;
  value: number;
  tone?: Tone | undefined;
  /** A color of the app's own. */
  color?: string | undefined;
  /** Drawn with stripes, for something that is there but cannot be used. */
  striped?: boolean | undefined;
}

export interface MeterProps {
  /** From 0 to `max`, or the parts that add up. Null means unknown, and draws an empty track. */
  value: number | null | readonly MeterPart[];
  /** Defaults to 1. */
  max?: number | undefined;
  label: string;
  hideLabel?: boolean | undefined;
  /** The value in words: "412 of 500 GB". */
  valueText?: string | undefined;
  /**
   * Where it turns amber and red. With `warning` above `danger`, low is bad. With `warning` below
   * `danger`, high is bad.
   */
  thresholds?: { warning: number; danger: number } | undefined;
  /** Fixes the tone instead. A full bar is never green unless this says so. */
  tone?: Tone | undefined;
  color?: string | undefined;
  /** A mark on the track, such as the point where alerts start. */
  marker?: { value: number; label: string } | undefined;
  size?: "sm" | "md" | "lg" | undefined;
  /** A line of facts under it. */
  note?: ReactNode | undefined;
}

/** How full or how healthy something is. */
export function Meter(props: MeterProps): ReactElement {
  return stub("Meter", props);
}
