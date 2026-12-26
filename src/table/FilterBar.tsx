import type { ReactElement, ReactNode } from "react";
import { stub } from "../lib/stub";

export interface FilterBarProps {
  /** Names the group of filters. */
  label: string;
  /** A `SearchField`. It gets the most room, and its own line on a phone. */
  search?: ReactNode | undefined;
  /** Selects, segmented controls and switches. They wrap, and pair up on a phone. */
  children?: ReactNode | undefined;
  /** What the filters leave: "12 of 48 keys". Announced when it changes. */
  result?: string | undefined;
  /** How many filters are on. Above 0 it shows "Clear filters". */
  active?: number | undefined;
  onClear?: (() => void) | undefined;
  /** The page's main button, such as "New key". It comes first on a phone. */
  action?: ReactNode | undefined;
  /** "flush" sits inside a section's frame, above its table. Defaults to "plain". */
  look?: "plain" | "flush" | undefined;
}

/** A search box and filters above a table or a list. */
export function FilterBar(props: FilterBarProps): ReactElement {
  return stub("FilterBar", props);
}
