import { notBuilt } from "../lib/stub";

export interface UnsavedGuardOptions {
  /** What would be lost, for the dialog: "the new schedule". */
  what?: string | undefined;
  /**
   * "leave" asks before a page change and before the tab closes. "close" asks only before the tab
   * closes, for drafts that survive moving between pages. Defaults to "leave".
   */
  when?: "leave" | "close" | undefined;
}

/**
 * Registers work that is not saved yet, while `dirty` is true. Several forms may register at once,
 * and one dialog asks for all of them.
 */
export function useUnsavedGuard(dirty: boolean, options?: UnsavedGuardOptions): void {
  notBuilt("useUnsavedGuard", dirty, options);
}

/** Whether anything on the page would be lost by leaving it. */
export function hasUnsaved(): boolean {
  notBuilt("hasUnsaved");
}

/**
 * Asks before leaving, if anything is unsaved. The app's router awaits this before every move,
 * including Back. Resolves to true when it may go. Needs a `ConfirmHost`.
 */
export function confirmLeave(): Promise<boolean> {
  notBuilt("confirmLeave");
}

/** Lets the next move pass without asking. Call it after a save, just before navigating. */
export function allowLeave(): void {
  notBuilt("allowLeave");
}
