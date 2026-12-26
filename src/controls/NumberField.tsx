import type { ReactElement, ReactNode, Ref } from "react";
import { stub } from "../lib/stub";
import type { ControlSize } from "../lib/types";

export interface NumberFieldProps {
  ref?: Ref<HTMLInputElement> | undefined;
  /** What is in the field, as text. "12e" and "" are allowed, because a person is still typing. */
  value: string;
  /** `number` is null while the text is empty, unreadable or outside the limits. */
  onValueChange: (text: string, number: number | null) => void;
  /** Called on Enter and when the field loses focus, only with a valid number that changed. */
  onCommit?: ((number: number) => void) | undefined;
  /** The saved text. Escape goes back to it. */
  savedValue?: string | undefined;
  min?: number | undefined;
  max?: number | undefined;
  /** Refuses a decimal point. */
  integer?: boolean | undefined;
  /** After the number, such as "minutes" or "%". */
  unit?: ReactNode | undefined;
  /** Before the number, such as "$". */
  prefix?: ReactNode | undefined;
  /** An easier way to read it, such as "2 h 30 min". */
  reading?: ReactNode | undefined;
  size?: ControlSize | undefined;
  /** The accessible name, outside a `FormField`. */
  label?: string | undefined;
  /** Replaces the built-in message for text it cannot accept. */
  error?: ReactNode | undefined;
  disabled?: boolean | undefined;
  lockedReason?: string | undefined;
  name?: string | undefined;
  placeholder?: string | undefined;
}

/**
 * A number typed as text. It never clamps, rounds or rewrites what was typed, and says what is wrong
 * instead. Use a `TextField` for amounts too large for a JavaScript number.
 */
export function NumberField(props: NumberFieldProps): ReactElement {
  return stub("NumberField", props);
}
