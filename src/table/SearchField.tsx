import type { KeyboardEvent, ReactElement, Ref } from "react";
import { stub } from "../lib/stub";
import type { ControlSize } from "../lib/types";

export interface SearchFieldProps {
  ref?: Ref<HTMLInputElement> | undefined;
  value: string;
  onChange: (value: string) => void;
  /** Names it, and is the placeholder unless one is given: "Search items". */
  label: string;
  placeholder?: string | undefined;
  /**
   * Waits this long after the last key before calling `onChange`, for a search on a server. Enter
   * and leaving the field do not wait. Defaults to 0.
   */
  settle?: number | undefined;
  /** Enter, such as to open the first match. */
  onEnter?: ((value: string) => void) | undefined;
  /** Runs before the field's own keys. Prevent the default to keep a key, such as an arrow. */
  onKeyDown?: ((event: KeyboardEvent<HTMLInputElement>) => void) | undefined;
  /** A key that focuses it from anywhere on the page, usually "/". Shown inside while it is empty. */
  shortcut?: string | undefined;
  /** A search is running. */
  busy?: boolean | undefined;
  size?: ControlSize | undefined;
}

/** A search box with a clear button. Escape clears it, and a second Escape leaves it. */
export function SearchField(props: SearchFieldProps): ReactElement {
  return stub("SearchField", props);
}
