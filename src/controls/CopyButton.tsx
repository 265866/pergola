import type { ReactElement } from "react";
import type { CopySource } from "../hooks/useClipboard";
import { stub } from "../lib/stub";
import type { ControlSize } from "../lib/types";

export interface CopyButtonProps {
  /** Exactly what is copied. Never read from the page. */
  value: CopySource;
  /** What is copied, for the accessible name: "Copy address". Defaults to the "copy" label. */
  label?: string | undefined;
  /** Shows the label beside the icon. */
  showLabel?: boolean | undefined;
  size?: ControlSize | undefined;
  /** Hides it until its row has the pointer or focus. Touch screens always show it. */
  quiet?: boolean | undefined;
  disabledReason?: string | undefined;
  onCopied?: (() => void) | undefined;
  /**
   * Copying is blocked. Without this, the button shows the whole value in a selected field, to copy
   * by hand.
   */
  onFailed?: (() => void) | undefined;
}

/** Copies a value and says whether it worked, in place and to a screen reader. */
export function CopyButton(props: CopyButtonProps): ReactElement {
  return stub("CopyButton", props, true);
}
