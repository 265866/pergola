import type { ReactElement, ReactNode } from "react";
import { stub } from "../lib/stub";
import type { Moment, Tone } from "../lib/types";

export interface TimelineItem {
  id: string;
  at: Moment;
  title: ReactNode;
  tone?: Tone | undefined;
  /** Replaces the dot. */
  icon?: ReactNode | undefined;
  detail?: ReactNode | undefined;
  /** At the end of the line, such as an amount or a tag. */
  end?: ReactNode | undefined;
  /** Opens under the item. */
  more?: ReactNode | undefined;
  /** Makes the item a link. */
  href?: string | undefined;
  /** Over, or not chosen. Its text keeps its contrast. */
  muted?: boolean | undefined;
  selected?: boolean | undefined;
}

export interface TimelineProps {
  /** Newest first, unless the app wants otherwise. The order is kept. */
  items: readonly TimelineItem[];
  /** Names the list for a screen reader. */
  label: string;
  /** Adds a heading for each day, with how many items it has. */
  days?: boolean | undefined;
  /** What the time column shows. Defaults to "age", and to "time" under day headings. */
  time?: "age" | "time" | "both" | undefined;
}

/** What happened, in order. New items appear without moving focus. */
export function Timeline(props: TimelineProps): ReactElement {
  return stub("Timeline", props);
}
