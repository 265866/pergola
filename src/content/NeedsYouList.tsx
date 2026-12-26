import type { ReactElement, ReactNode } from "react";
import type { ConfirmOptions } from "../controls/ConfirmDialog";
import { notBuilt, stub } from "../lib/stub";
import type { Moment } from "../lib/types";
import type { Severity } from "./SeverityTag";

export type NeedsYouAction =
  /** Opens a page. */
  | {
      label: string;
      /** Used on phones. */
      shortLabel?: string | undefined;
      href: string;
      external?: boolean | undefined;
    }
  /** Runs something. The text it resolves to is shown as the result: "Backed up". */
  | {
      label: string;
      shortLabel?: string | undefined;
      run: () => Promise<string>;
      confirm?: ConfirmOptions | undefined;
    }
  /** Nothing to press, only what to do. */
  | { note: string };

export interface NeedsYouItem {
  /** Stays the same across refreshes, so focus and results stay with it. */
  id: string;
  severity: Severity;
  /** Where it comes from: "Backups". */
  category?: string | undefined;
  /** Since when. */
  since?: Moment | null | undefined;
  title: string;
  detail?: ReactNode | undefined;
  /** An id or a serial number. Never shortened. */
  code?: string | undefined;
  icon?: ReactNode | undefined;
  action?: NeedsYouAction | undefined;
}

/** What each item's action is doing. Keep it above the list, so a result outlives its item. */
export interface NeedsYouRuns {
  /** Starts an item's action, once. */
  start: (item: NeedsYouItem) => void;
  get: (id: string) => NeedsYouRun | undefined;
  /** Finished runs whose item has gone, newest first. They last ten minutes. */
  finished: readonly NeedsYouRun[];
}

export interface NeedsYouRun {
  id: string;
  title: string;
  state: "running" | "done" | "failed";
  /** The result, or why it failed. */
  text: string;
  at: number;
}

export function useNeedsYouRuns(): NeedsYouRuns {
  return notBuilt("useNeedsYouRuns");
}

export interface NeedsYouListProps {
  /** Worst first. The list keeps the order it is given. */
  items: readonly NeedsYouItem[];
  /** From `useNeedsYouRuns()` in the page. Without it the list keeps its own. */
  runs?: NeedsYouRuns | undefined;
  /** Defaults to the "needsYou" label. */
  title?: string | undefined;
  /** The calm line when nothing is waiting. Null hides the whole list instead. */
  empty?: string | null | undefined;
  /** Shows this many, then "+3 more". */
  limit?: number | undefined;
  loading?: boolean | undefined;
  error?: string | null | undefined;
  onRetry?: (() => void) | undefined;
  stale?: boolean | undefined;
}

/** Things only the reader can fix, with one action each. Belongs in the page's `rail`. */
export function NeedsYouList(props: NeedsYouListProps): ReactElement {
  return stub("NeedsYouList", props);
}
