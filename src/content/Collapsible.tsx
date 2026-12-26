import type { ReactElement, ReactNode } from "react";
import { stub } from "../lib/stub";

export interface CollapsibleProps {
  /** What the toggle says. It may hold text, a count or badges, but nothing that can be clicked. */
  summary: ReactNode;
  /** Links and buttons on the same line, beside the toggle and not inside it. */
  actions?: ReactNode | undefined;
  open?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  /**
   * "row" is a full-width bar with a line under it. "text" is a small button in the flow of a page.
   * Defaults to "row".
   */
  look?: "row" | "text" | undefined;
  /** Keeps closed content in the page, so a half-typed form survives. Defaults to false. */
  keepMounted?: boolean | undefined;
  children: ReactNode;
}

/** Content behind a toggle. Closed content is not in the page unless it is asked to stay. */
export function Collapsible(props: CollapsibleProps): ReactElement {
  return stub("Collapsible", props);
}

export interface LineClampProps {
  /** How many lines show before "Show all". */
  lines: number;
  children: ReactNode;
}

/** Long text cut to a few lines. The button appears only when something is hidden. */
export function LineClamp(props: LineClampProps): ReactElement {
  return stub("LineClamp", props);
}
