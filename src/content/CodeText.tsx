import type { ReactElement, ReactNode } from "react";
import { stub } from "../lib/stub";

export interface CodeTextProps {
  /** Shown exactly as given, with ligatures off. */
  children: ReactNode;
  /** "chip" has a background, for code inside a sentence. Defaults to "plain". */
  look?: "plain" | "chip" | undefined;
  muted?: boolean | undefined;
  /**
   * "wrap" breaks anywhere. "middle" cuts the middle when it does not fit, and never belongs on an
   * address, a hash or a key a person must check. Defaults to "wrap".
   */
  overflow?: "wrap" | "nowrap" | "middle" | undefined;
  /** One click selects all of it. */
  selectAll?: boolean | undefined;
}

/** An id, a path or a number in the code font. */
export function CodeText(props: CodeTextProps): ReactElement {
  return stub("CodeText", props, true);
}

export interface CodeBlockProps {
  code: string;
  title?: string | undefined;
  /** Shows a copy button. Defaults to true. */
  copy?: boolean | undefined;
  /** Pixels before it scrolls. */
  maxHeight?: number | undefined;
  /** Breaks long lines instead of scrolling sideways. Defaults to true. */
  wrap?: boolean | undefined;
  /** Hides secrets, in what is shown and in what is copied. */
  redact?: ((code: string) => string) | undefined;
}

/** A block of code or raw data. Spaces and line ends stay as they are. */
export function CodeBlock(props: CodeBlockProps): ReactElement {
  return stub("CodeBlock", props);
}

/** Text in which `backticks` become code chips. Nothing else is read as markup. */
export function CodeSpans(props: { text: string }): ReactElement {
  return stub("CodeSpans", props, true);
}
