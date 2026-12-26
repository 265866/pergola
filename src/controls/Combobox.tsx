import type { ReactElement, ReactNode, Ref } from "react";
import { stub } from "../lib/stub";
import type { ControlSize } from "../lib/types";

export interface ComboboxOption {
  value: string;
  /** Plain text. It is what typing matches, unless `search` is given. */
  label: string;
  /** Richer content for the list, such as chips. */
  content?: ReactNode | undefined;
  /** More words that find it. */
  search?: string | undefined;
  /** A second line. Never shortened, because it may be a full address. */
  detail?: ReactNode | undefined;
  /** A muted column at the end. */
  hint?: ReactNode | undefined;
  group?: string | undefined;
  disabledReason?: string | undefined;
}

interface ComboboxBase {
  ref?: Ref<HTMLElement> | undefined;
  options: readonly ComboboxOption[];
  /** The accessible name, outside a `FormField`. */
  label?: string | undefined;
  placeholder?: string | undefined;
  /** Replaces the match. The default finds every typed word, in any order, ignoring case. */
  filter?: ((option: ComboboxOption, query: string) => boolean) | undefined;
  /** Shown when nothing matches. Defaults to the "noMatch" label. */
  empty?: ReactNode | undefined;
  loading?: boolean | undefined;
  mono?: boolean | undefined;
  size?: ControlSize | undefined;
  invalid?: boolean | undefined;
  disabled?: boolean | undefined;
  defaultOpen?: boolean | undefined;
}

/** Picks one of the options. */
export interface ComboboxPickProps extends ComboboxBase {
  mode?: "pick" | undefined;
  value: string | null;
  onChange: (value: string) => void;
  /** "button" opens a list with a search field in it. "input" types in place. Defaults to "button". */
  trigger?: "button" | "input" | undefined;
  /** What the closed control shows. Defaults to the option's label. */
  display?: ReactNode | undefined;
  /** The text for a value that is not among the options, such as a pinned older version. */
  missingLabel?: ((value: string) => string) | undefined;
  /** Hides the search field while there are fewer options than this. Defaults to 8. */
  searchFrom?: number | undefined;
  /** Adds a last option that makes a new one from the typed text. */
  onCreate?: ((text: string) => void) | undefined;
}

/** Takes any text and offers suggestions. */
export interface ComboboxFreeProps extends ComboboxBase {
  mode: "free";
  value: string;
  onChange: (value: string) => void;
  /** Called when a suggestion is chosen, not when it is typed. */
  onPick?: ((option: ComboboxOption) => void) | undefined;
}

export type ComboboxProps = ComboboxPickProps | ComboboxFreeProps;

/** A choice from a long list, found by typing. */
export function Combobox(props: ComboboxProps): ReactElement {
  return stub("Combobox", props);
}
