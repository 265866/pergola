import type { ReactElement, ReactNode } from "react";
import { stub } from "../lib/stub";

export interface SaveBarProps {
  /** Shows the bar. It slides away when false and keeps its last text while it does. */
  open: boolean;
  /** What is waiting, such as "3 unsaved changes". */
  status: ReactNode;
  /** Defaults to the "save" label. Say what it does: "Review and save". */
  saveLabel?: string | undefined;
  /** Submits the form with this id instead of calling `onSave`. */
  form?: string | undefined;
  onSave?: (() => void) | undefined;
  onDiscard?: (() => void) | undefined;
  busy?: boolean | undefined;
  disabledReason?: string | undefined;
  /** Why the last save failed. */
  error?: ReactNode | undefined;
  onRetry?: (() => void) | undefined;
  /** "page" sticks to the bottom of the window. "inline" is the last row of a card. */
  placement?: "page" | "inline" | undefined;
}

/** Save and Discard for a page of edits. It sets `--pg-save-bar-height` so nothing hides under it. */
export function SaveBar(props: SaveBarProps): ReactElement {
  return stub("SaveBar", props);
}
