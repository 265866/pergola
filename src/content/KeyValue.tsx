import type { ReactElement, ReactNode } from "react";
import { stub } from "../lib/stub";
import type { Tone } from "../lib/types";

export interface KeyValueProps {
  /**
   * "rows" puts labels in a column as wide as the longest. "grid" puts each label above its value,
   * in as many columns as fit. "ends" puts the value at the far end, for a receipt. Defaults to
   * "rows".
   */
  layout?: "rows" | "grid" | "ends" | undefined;
  /** A line between rows. */
  divided?: boolean | undefined;
  /** Names the list for a screen reader. */
  label?: string | undefined;
  /** `KeyValueRow` elements. Null children are skipped. */
  children: ReactNode;
}

/** Labels and values, in a real `<dl>`. Values wrap anywhere, so a long id is never cut. */
export function KeyValue(props: KeyValueProps): ReactElement {
  return stub("KeyValue", props);
}

export interface KeyValueRowProps {
  label: ReactNode;
  mono?: boolean | undefined;
  tone?: Tone | undefined;
  /** Under the value, muted. */
  note?: ReactNode | undefined;
  /** At the end of the row, usually a `CopyButton`. */
  action?: ReactNode | undefined;
  /** Heavier, for a total. */
  strong?: boolean | undefined;
  /** Takes the full width in "grid". */
  wide?: boolean | undefined;
  /** The value. Null, undefined and "" show a dash. */
  children?: ReactNode | undefined;
}

export function KeyValueRow(props: KeyValueRowProps): ReactElement {
  return stub("KeyValueRow", props);
}
