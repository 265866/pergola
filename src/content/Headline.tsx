import type { ReactElement, ReactNode } from "react";
import { stub } from "../lib/stub";

/** "idle" means there is nothing to judge yet. "unknown" means it could not be read. */
export type HeadlineState = "good" | "warning" | "problem" | "idle" | "unknown" | "loading";

/** One part of a sentence such as "1 taken down · 1 failing". */
export interface HeadlinePart {
  id: string;
  text: string;
  state?: HeadlineState | undefined;
  /** Makes it a toggle that filters the page. */
  onToggle?: ((pressed: boolean) => void) | undefined;
  pressed?: boolean | undefined;
}

export interface HeadlineProps {
  state: HeadlineState;
  /** One sentence that says how things are, or the parts of one. */
  title: string | readonly HeadlinePart[];
  /** A line of facts under it. */
  detail?: ReactNode | undefined;
  /** A few words above it, such as the site's name. */
  eyebrow?: ReactNode | undefined;
  /** Replaces the icon that goes with the state. */
  icon?: ReactNode | undefined;
  /** The one main button. It stays on phones, under the text. */
  action?: ReactNode | undefined;
  /** A meter or another single line under the detail. */
  children?: ReactNode | undefined;
  /** Marks the sentence as out of date. */
  stale?: boolean | undefined;
  /** Why the last read failed. The last sentence stays, marked as stale. */
  error?: string | null | undefined;
  onRetry?: (() => void) | undefined;
  /** Defaults to 1, because an overview has no other main heading. */
  headingLevel?: 1 | 2 | undefined;
}

/** The page's answer to "is everything all right?". Keeps its height while it loads. */
export function Headline(props: HeadlineProps): ReactElement {
  return stub("Headline", props);
}
