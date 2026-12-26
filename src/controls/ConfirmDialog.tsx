import type { ReactElement, ReactNode } from "react";
import { notBuilt, stub } from "../lib/stub";

export interface ConfirmOptions {
  /** A question that names the thing: "Delete the staging key?" */
  title: string;
  /** What will happen. Text, paragraphs or a list. */
  body?: ReactNode | undefined;
  /** Facts about the thing, shown as label and value. */
  facts?: readonly { label: string; value: ReactNode }[] | undefined;
  /** Values that will change, shown as old and new. */
  changes?: readonly { label: string; from: ReactNode; to: ReactNode }[] | undefined;
  /** A loss that cannot be undone, in a danger callout. */
  warning?: ReactNode | undefined;
  /** Says what the button does: "Delete key". Never "OK" or "Yes". */
  action: string;
  /** Defaults to the "cancel" label. */
  cancel?: string | undefined;
  /** "danger" fills the button in red. Focus starts on Cancel either way. Defaults to "normal". */
  tone?: "normal" | "danger" | undefined;
  /** Text that must be typed before the action works, such as the key's name. */
  typeToConfirm?: string | undefined;
  /** Only tells. It has one button, and it resolves to true. */
  tellOnly?: boolean | undefined;
  /**
   * Does the work with the dialog open and busy. If it throws, the message shows inside and the
   * person can try again. Without it, the dialog closes on the click.
   */
  onConfirm?: (() => Promise<void>) | undefined;
}

export interface ConfirmDialogProps extends ConfirmOptions {
  open: boolean;
  /** True when confirmed, false when cancelled. Called once per opening. */
  onResult: (confirmed: boolean) => void;
}

/** Asks before something that matters. Enter in it never confirms by accident. */
export function ConfirmDialog(props: ConfirmDialogProps): ReactElement {
  return stub("ConfirmDialog", props);
}

/**
 * Asks from code, outside React too. Resolves to true when confirmed. Asking again while one is
 * open cancels the first. Needs one `ConfirmHost` on the page.
 */
export function confirm(options: ConfirmOptions): Promise<boolean> {
  notBuilt("confirm", options);
}

/** Cancels the open question, such as when the person is signed out. */
export function cancelConfirm(): void {
  notBuilt("cancelConfirm");
}

/** Shows what `confirm()` asks. Put one inside the provider. */
export function ConfirmHost(): ReactElement {
  return stub("ConfirmHost", {});
}
