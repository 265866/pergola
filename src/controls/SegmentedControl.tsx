import type { ReactElement, ReactNode } from "react";
import { stub } from "../lib/stub";
import type { ControlSize } from "../lib/types";

export interface Segment<Value extends string = string> {
  value: Value;
  /** The accessible name, and the text unless `content` or `iconOnly` replaces it. */
  label: string;
  icon?: ReactNode | undefined;
  /** Shows only the icon. The label becomes its tooltip. */
  iconOnly?: boolean | undefined;
  content?: ReactNode | undefined;
  count?: number | string | undefined;
  disabledReason?: string | undefined;
  /** Makes every segment a link, when the choice lives in the URL. Give it to all or none. */
  href?: string | undefined;
}

export interface SegmentedControlProps<Value extends string = string> {
  /** Null while nothing is chosen yet. */
  value: Value | null;
  onChange?: ((value: Value) => void) | undefined;
  options: readonly Segment<Value>[];
  /** Names the group. */
  label: string;
  size?: ControlSize | undefined;
  /** Shares the full width equally. Always so on a phone, unless `overflow` is "scroll". */
  block?: boolean | undefined;
  /** "scroll" keeps one line, for filters with many states. Defaults to "wrap". */
  overflow?: "wrap" | "scroll" | undefined;
  /** Leaves out options whose count is 0, except the chosen one. */
  hideEmpty?: boolean | undefined;
  /**
   * "select" chooses as the arrow keys move. "focus" waits for Space or Enter, for a choice that
   * saves at once. Defaults to "select".
   */
  arrows?: "select" | "focus" | undefined;
  invalid?: boolean | undefined;
}

/** One choice out of two to six, all visible. A real radio group, or a list of links. */
export function SegmentedControl<Value extends string = string>(
  props: SegmentedControlProps<Value>,
): ReactElement {
  return stub("SegmentedControl", props);
}
