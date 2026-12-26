import type { ReactElement, ReactNode } from "react";
import { stub } from "../lib/stub";
import type { NavGroup } from "./nav";

export interface SettingsLayoutProps {
  /** Pages of settings. Leave it out for a single page. */
  sections?: readonly NavGroup[] | undefined;
  currentPath?: string | undefined;
  /** Names the list of pages. Defaults to the "settings" label. */
  label?: string | undefined;
  /**
   * "column" keeps one readable column. "cards" puts sections in two columns where they fit.
   * Defaults to "column".
   */
  content?: "column" | "cards" | undefined;
  children: ReactNode;
}

/**
 * Settings pages: their list beside the content in wide windows, and above it, all visible, in
 * narrow ones and on phones.
 */
export function SettingsLayout(props: SettingsLayoutProps): ReactElement {
  return stub("SettingsLayout", props);
}
