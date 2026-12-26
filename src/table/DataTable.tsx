import type { ReactElement, ReactNode } from "react";
import { notBuilt, stub } from "../lib/stub";

export interface TableSort {
  /** A column's id. */
  column: string;
  direction: "asc" | "desc";
}

/** Anything a column can sort by. Null, undefined, "" and NaN are blank, and always come last. */
export type SortValue = string | number | bigint | boolean | Date | null | undefined;

/** Where a cell goes when rows become cards. Lines fill from the top, and an unused line is skipped. */
export interface CardPlace {
  /** 1 is the top line. */
  line: 1 | 2 | 3 | 4 | 5 | 6;
  /** "full" takes the whole line. Defaults to "start". */
  side?: "start" | "end" | "full" | undefined;
  /** Writes the column's header before the value. Defaults to false. */
  label?: boolean | undefined;
}

export interface TableColumn<Row> {
  id: string;
  header: ReactNode;
  /** The header as plain text, for the sort menu and screen readers, when `header` is an element. */
  name?: string | undefined;
  cell: (row: Row) => ReactNode;
  /**
   * "number" aligns to the end with even digits. "code" uses the code font. "muted" is for facts
   * that matter less. "actions" holds buttons and never cuts them. Defaults to "text".
   */
  kind?: "text" | "number" | "code" | "muted" | "actions" | undefined;
  /** Any CSS width. Columns without one share what is left. */
  width?: string | undefined;
  /** Wraps instead of cutting. Always so for "code", which is never cut. */
  wrap?: boolean | undefined;
  /**
   * How long it stays as the table narrows. 1 never leaves. 2, 3 and 4 leave when the table is
   * under 600, 760 and 960px. A card shows them again. Defaults to 1.
   */
  priority?: 1 | 2 | 3 | 4 | undefined;
  /** Where it goes on a card, or false to leave it out. Defaults to a labelled line of its own. */
  card?: CardPlace | false | undefined;
  /** Makes the header sort. The value is the direction a first click gives. */
  sort?: "asc" | "desc" | undefined;
  /** What it sorts by. Needed with `sort`, unless the app sorts the rows itself. */
  sortValue?: ((row: Row) => SortValue) | undefined;
}

export interface TableGroup<Row> {
  id: string;
  title: ReactNode;
  count?: number | string | undefined;
  /** At the end of the group's line. */
  end?: ReactNode | undefined;
  /** Values under the columns, by column id, such as a total. */
  cells?: Readonly<Record<string, ReactNode>> | undefined;
  rows: readonly Row[];
  /** Shown when the group has no rows. Without it an empty group shows only its line. */
  empty?: ReactNode | undefined;
  /** Folds it. The app keeps the state. */
  open?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  /** A row after the last one, such as "Load more". */
  footer?: ReactNode | undefined;
}

/** What is special about one row. */
export interface TableRowState {
  /**
   * Makes the whole row one link. The first column holds a real anchor, so a middle click works,
   * and buttons in other cells still do their own thing. Do not put a link in the first column too.
   */
  href?: string | undefined;
  external?: boolean | undefined;
  /** The open or chosen row. */
  selected?: boolean | undefined;
  /** Matters less now. Its text keeps its contrast. */
  muted?: boolean | undefined;
  /** Just changed. A tint marks it until this turns false. */
  fresh?: boolean | undefined;
  /** Replaces the cells while the row is edited in place. The row keeps its key and its spot. */
  editor?: ReactNode | undefined;
  /** A full-width line under the cells, such as why an action was refused. */
  below?: ReactNode | undefined;
  /** The row was removed. Its cells give way to this text and Undo, until the app drops the row. */
  removed?: { text: ReactNode; onUndo?: (() => void) | undefined } | undefined;
}

export interface DataTableProps<Row> {
  /** Names the table. Not shown. */
  label: string;
  columns: readonly TableColumn<Row>[];
  /** Give `rows` or `groups`. */
  rows?: readonly Row[] | undefined;
  groups?: readonly TableGroup<Row>[] | undefined;
  /** The same for the same row, always. An edited row keeps its text because of it. */
  rowKey: (row: Row) => string;
  rowState?: ((row: Row) => TableRowState) | undefined;
  /** 36 or 28px. Defaults to "normal". */
  density?: "normal" | "compact" | undefined;
  /** The current sort. The app holds it, so it can live in the URL. */
  sort?: TableSort | null | undefined;
  onSortChange?: ((sort: TableSort) => void) | undefined;
  /** Makes each sort a link instead. */
  sortHref?: ((sort: TableSort) => string) | undefined;
  /** The rows come already sorted, from a server. Defaults to false. */
  presorted?: boolean | undefined;
  /**
   * Rows become cards when the table itself is narrower than this, in pixels. False keeps the table
   * and lets it scroll sideways, with an edge that shows there is more. Defaults to 560.
   */
  cardsBelow?: 480 | 560 | 640 | 720 | 960 | 1120 | false | undefined;
  /** Keeps the header in view under the page strip. Defaults to true. */
  stickyHeader?: boolean | undefined;
  /** The first read is running. Shows placeholder rows under the real header. */
  loading?: boolean | undefined;
  /** How many placeholder rows. Defaults to 5. */
  loadingRows?: number | undefined;
  /** Why the last read failed. Rows that are already here stay, marked as stale. */
  error?: string | null | undefined;
  onRetry?: (() => void) | undefined;
  stale?: boolean | undefined;
  /** A filter is on, so no rows means no match. */
  filtered?: boolean | undefined;
  /** Shown when there is nothing yet: an `EmptyState` with `look="line"`, or text. */
  empty?: ReactNode | undefined;
  /** Shown when a filter hides everything. Defaults to the "noMatch" label. */
  noMatch?: ReactNode | undefined;
  /** Under the last row, such as `LoadMore`. */
  footer?: ReactNode | undefined;
}

/**
 * The one table. Every row is in the page once, so the browser's find reaches it and half-typed text
 * survives a refresh or a resize. It draws no frame: put it in a `Section`.
 */
export function DataTable<Row>(props: DataTableProps<Row>): ReactElement {
  return stub("DataTable", props);
}

/** Sorts rows the way the table does: blanks last in both directions, and equal rows keep order. */
export function sortRows<Row>(
  rows: readonly Row[],
  columns: readonly TableColumn<Row>[],
  sort: TableSort | null | undefined,
): readonly Row[] {
  return notBuilt("sortRows", rows, columns, sort);
}
