import type { ReactElement, ReactNode } from "react";
import { stub } from "../lib/stub";
import type { Tone } from "../lib/types";

export interface StatTilesProps {
  /**
   * "tiles" joins them in one frame, with a line between. "inline" has no frame, for figures in a
   * header. Defaults to "tiles".
   */
  look?: "tiles" | "inline" | undefined;
  /** The most in one row. They halve as the space narrows, down to two. Defaults to 4. */
  columns?: 2 | 3 | 4 | 6 | 8 | undefined;
  /** Names the group for a screen reader. */
  label?: string | undefined;
  /** `StatTile` elements. */
  children: ReactNode;
}

/** Figures side by side. */
export function StatTiles(props: StatTilesProps): ReactElement {
  return stub("StatTiles", props);
}

export interface StatTileProps {
  label: string;
  /** Already formatted. Null shows a dash. */
  value: ReactNode;
  /** Small, after the value. */
  unit?: string | undefined;
  icon?: ReactNode | undefined;
  /** Colors the value, when it is a problem. */
  tone?: Tone | undefined;
  /** A change, such as "+12%". The tone says whether it is good. */
  delta?: { text: string; tone?: Tone | undefined } | undefined;
  /** Under the value. May hold a button or a time. */
  note?: ReactNode | undefined;
  /** A small chart, in the place of the note or under it. */
  chart?: ReactNode | undefined;
  /** Makes the whole tile a link. A button in the note still works. */
  href?: string | undefined;
  /** Shows a placeholder where the value goes, under the real label. */
  loading?: boolean | undefined;
}

export function StatTile(props: StatTileProps): ReactElement {
  return stub("StatTile", props);
}
