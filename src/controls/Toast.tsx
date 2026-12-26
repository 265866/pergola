import type { ReactElement, ReactNode } from "react";
import { notBuilt, stub } from "../lib/stub";
import type { ActionItem } from "../lib/types";

export interface ToastOptions {
  /** "ok" and "info" leave on their own. "warning" and "danger" stay until dismissed. */
  tone?: "ok" | "info" | "warning" | "danger" | undefined;
  title: ReactNode;
  detail?: ReactNode | undefined;
  /** One thing to do about it, such as Undo or a link. */
  action?: ActionItem | undefined;
  /**
   * What it is about, such as an item's id. A newer toast about the same thing replaces the older
   * one, and `dismissToast` can clear it once that thing is opened.
   */
  about?: string | undefined;
  /** Milliseconds, or false to stay. Defaults to 4000, and 8000 with an action. */
  duration?: number | false | undefined;
}

/** Shows a toast, from anywhere. Returns an id for `dismissToast`. Needs one `ToastHost`. */
export function toast(options: ToastOptions): string {
  notBuilt("toast", options);
}

/** Dismisses a toast by its id, or every toast about something. */
export function dismissToast(target: string | { about: string }): void {
  notBuilt("dismissToast", target);
}

/** Clears everything, such as at sign-out. */
export function clearToasts(): void {
  notBuilt("clearToasts");
}

export interface ToastHostProps {
  /** How many show at once. Older quiet ones leave first, and a problem never does. Defaults to 3. */
  max?: number | undefined;
}

/**
 * Shows the toasts: bottom right, above any save bar, and under the page strip on a phone. Put one
 * inside the provider.
 */
export function ToastHost(props: ToastHostProps): ReactElement {
  return stub("ToastHost", props);
}
