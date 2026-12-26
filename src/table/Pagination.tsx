import type { ReactElement, ReactNode } from "react";
import { stub } from "../lib/stub";

/** One way to go. An address, a function, or null when there is nothing that way. */
export type PageTarget = { href: string } | { onSelect: () => void } | null;

export interface PaginationProps {
  /** Names the navigation: "Alerts pages". */
  label: string;
  newer: PageTarget;
  older: PageTarget;
  /** Where the reader is: "51 to 100", or "Page 2 of 7". */
  range?: string | undefined;
  busy?: boolean | undefined;
}

/** Newer and Older. It needs no total, because many logs do not know theirs. */
export function Pagination(props: PaginationProps): ReactElement {
  return stub("Pagination", props);
}

export interface LoadMoreProps {
  /** Loads the next part. Null means the end was reached. */
  onMore: (() => void) | null;
  /** Says how much: "Show 50 more". Defaults to the "loadMore" label. */
  label?: string | undefined;
  busy?: boolean | undefined;
  /** Why the last part did not load. The button becomes Retry, and `auto` stops. */
  error?: string | null | undefined;
  /** At the start of the line, such as "150 of 1,204". */
  note?: ReactNode | undefined;
  /** Shown at the end: "Start of history". */
  end?: string | undefined;
  /** Also loads when it scrolls into view. The button stays, for a keyboard. Defaults to false. */
  auto?: boolean | undefined;
}

/** Adds more rows under the ones already here. */
export function LoadMore(props: LoadMoreProps): ReactElement {
  return stub("LoadMore", props);
}
