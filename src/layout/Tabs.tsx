import type { ReactElement, ReactNode } from "react";
import { stub } from "../lib/stub";
import type { NavBadgeValue } from "./nav";

export interface TabItem {
  /** Unique among the tabs. */
  id: string;
  label: string;
  icon?: ReactNode | undefined;
  count?: number | string | undefined;
  badge?: NavBadgeValue | undefined;
  /** Has changes that are not saved. */
  dirty?: boolean | undefined;
  /** Keeps its place but cannot be opened, with the reason in its tooltip and its name. */
  disabledReason?: string | undefined;
  /** Where it goes, when tabs are pages. Give it to all of them or none. */
  href?: string | undefined;
}

export interface TabsProps {
  /** Names the group: "Item pages". */
  label: string;
  tabs: readonly TabItem[];
  current: string;
  /** Needed for tabs without addresses. */
  onChange?: ((id: string) => void) | undefined;
  /**
   * "scroll" keeps one line and brings the current tab into view. "wrap" shows them all. Defaults
   * to "scroll".
   */
  overflow?: "scroll" | "wrap" | undefined;
  /** Stays under the page strip as the page scrolls. */
  sticky?: boolean | undefined;
  /** Shown before the tabs only while they are stuck, such as the item's name. */
  stuckLead?: ReactNode | undefined;
  /** The panel of the current tab, for tabs without addresses. */
  children?: ReactNode | undefined;
}

/**
 * With addresses it is navigation: a list of links with `aria-current`. Without them it is a real
 * tab list with a panel. Only the current panel is in the page.
 */
export function Tabs(props: TabsProps): ReactElement {
  return stub("Tabs", props);
}
