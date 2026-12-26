import type { InputHTMLAttributes, ReactElement, ReactNode, Ref } from "react";
import { stub } from "../lib/stub";
import type { ControlSize } from "../lib/types";

export interface TextFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "prefix" | "onChange" | "value"> {
  ref?: Ref<HTMLInputElement> | undefined;
  value: string;
  /** The text exactly as typed. Nothing is trimmed, recased or formatted. */
  onValueChange: (value: string) => void;
  size?: ControlSize | undefined;
  /** For addresses, keys and codes. Also turns off spelling and capitals. */
  mono?: boolean | undefined;
  /** Inside the field, before the text. */
  prefix?: ReactNode | undefined;
  /** Inside the field, after the text. */
  suffix?: ReactNode | undefined;
  /** Adds Show and Hide to a password. */
  reveal?: boolean | undefined;
  /** Marks it as wrong. A `FormField` with an error does this by itself. */
  invalid?: boolean | undefined;
  /** Suggestions from the browser. For anything richer, use `Combobox`. */
  suggestions?: readonly string[] | undefined;
  /** Why it cannot be edited, written under it. */
  lockedReason?: string | undefined;
}

/** One line of text. Every native attribute passes through, `autoComplete` included. */
export function TextField(props: TextFieldProps): ReactElement {
  return stub("TextField", props);
}
