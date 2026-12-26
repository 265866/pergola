import type { ReactElement } from "react";
import { stub } from "../lib/stub";
import type { Moment } from "../lib/types";

export interface UpdatedAgoProps {
  /** When the data on screen was read. Null means nothing has loaded. */
  at: Moment | null | undefined;
  /** The last try failed. The text turns to the danger color and says how old the data is. */
  failed?: boolean | undefined;
  /** Why it failed, for the tooltip and for a screen reader. */
  error?: string | undefined;
  /** How often it refreshes, such as "every 15 s". Hidden on phones. */
  interval?: string | undefined;
  /** "8 s ago" instead of "updated 8 s ago". The page strip uses it on phones. */
  compact?: boolean | undefined;
  /** Shows nothing until the data is this old, in milliseconds. */
  hideUntil?: number | undefined;
  /** Replaces the words before the age, such as "synced". Defaults to the "updated" label. */
  verb?: string | undefined;
  className?: string | undefined;
}

/** How old the data on screen is. Keeps its width as it counts, and never sits in a live region. */
export function UpdatedAgo(props: UpdatedAgoProps): ReactElement {
  return stub("UpdatedAgo", props, true);
}
