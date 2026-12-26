import type { ErrorInfo, ReactElement, ReactNode } from "react";
import { stub } from "../lib/stub";

export interface ErrorStateProps {
  /** What could not be done: "Could not load the queue". Defaults to the "loadFailed" label. */
  title?: string | undefined;
  /** The full message, wrapped and never cut. */
  error?: string | undefined;
  /** Writes the message in the code font. */
  mono?: boolean | undefined;
  /** Shows Retry. Leave it out when trying again cannot help, such as for a page not found. */
  onRetry?: (() => void) | undefined;
  retrying?: boolean | undefined;
  /** What happens without the reader, such as "Trying again every 3 s". */
  note?: ReactNode | undefined;
  /** "line" fits above old data or in a table. "page" is for a whole page. Defaults to "panel". */
  look?: "line" | "panel" | "page" | undefined;
  /** Another way on, such as a link back. */
  action?: ReactNode | undefined;
}

/** Something failed, in place of the content or above it. Always an alert. */
export function ErrorState(props: ErrorStateProps): ReactElement {
  return stub("ErrorState", props);
}

export interface ErrorBoundaryProps {
  /** Tries again when this changes, such as the current path. */
  resetKey?: string | undefined;
  /** Replaces the page-sized `ErrorState`. */
  fallback?: ((error: Error, reset: () => void) => ReactNode) | undefined;
  onError?: ((error: Error, info: ErrorInfo) => void) | undefined;
  children?: ReactNode | undefined;
}

/** Keeps a crash in one part of the page from emptying the rest. */
export function ErrorBoundary(props: ErrorBoundaryProps): ReactElement {
  return stub("ErrorBoundary", props);
}
