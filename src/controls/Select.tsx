import type { ReactElement, ReactNode } from "react";
import { stub } from "../lib/stub";
import type { ControlSize } from "../lib/types";

export interface SelectOption<Value extends string = string> {
  value: Value;
  /** Plain text, for the phone's own picker and for typing ahead. */
  label: string;
  /** Richer content for the popup. */
  content?: ReactNode | undefined;
  /** A heading it sits under. */
  group?: string | undefined;
  /** Blocks it, and is written after its label. */
  disabledReason?: string | undefined;
}

export interface SelectProps<Value extends string = string> {
  value: Value | null;
  onChange: (value: Value) => void;
  options: readonly SelectOption<Value>[];
  /** The accessible name, outside a `FormField`. */
  label?: string | undefined;
  /** Written before the chosen label, such as "Sort:". */
  prefix?: string | undefined;
  /** Shown while `value` is null. */
  placeholder?: string | undefined;
  /**
   * The text for a value that is not among the options, such as a deleted item in a saved filter.
   * Defaults to the "notInList" label. The raw value never shows by itself.
   */
  missingLabel?: ((value: Value) => string) | undefined;
  size?: ControlSize | undefined;
  /** "content" is as wide as the longest option. Defaults to "full" in a field, else "content". */
  width?: "full" | "content" | undefined;
  /**
   * When to use the browser's own picker. "touch" does so on phones and tablets, where it is
   * easier. Defaults to "touch".
   */
  native?: "touch" | "always" | "never" | undefined;
  invalid?: boolean | undefined;
  disabled?: boolean | undefined;
  name?: string | undefined;
}

/** One choice from a list that fits in the head. For a long list, use `Combobox`. */
export function Select<Value extends string = string>(props: SelectProps<Value>): ReactElement {
  return stub("Select", props, true);
}
