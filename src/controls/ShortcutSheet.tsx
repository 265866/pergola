import type { ReactElement, ReactNode } from "react";
import type { Shortcut } from "../hooks/useShortcuts";
import { stub } from "../lib/stub";

export interface ShortcutSheetProps {
  open: boolean;
  onClose: () => void;
  /** Defaults to every shortcut that is active now. */
  shortcuts?: readonly Pick<Shortcut, "keys" | "label" | "group">[] | undefined;
  /** Extra text under the list. */
  note?: ReactNode | undefined;
}

/** The list of shortcuts, in a dialog. The app opens it from "?" and from a button. */
export function ShortcutSheet(props: ShortcutSheetProps): ReactElement {
  return stub("ShortcutSheet", props);
}

/** One key or combination, drawn as keys. */
export function Keys(props: { keys: string }): ReactElement {
  return stub("Keys", props, true);
}
