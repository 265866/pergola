import type { ReactElement, ReactNode } from "react";
import { stub } from "../lib/stub";
import type { Tone } from "../lib/types";

export interface StatusLabelProps {
  tone: Tone;
  /** Written exactly as given. */
  children: ReactNode;
  /**
   * "auto" is quiet for `ok` and `neutral`, a dot and a word, and a filled pill for the rest. "dot"
   * and "pill" fix the look, such as in a table where every row has a status. Defaults to "auto".
   */
  look?: "auto" | "dot" | "pill" | "outline" | undefined;
  /** Replaces the dot. */
  icon?: ReactNode | undefined;
  /** A color of the app's own for the dot, when no tone fits. The words keep the text color. */
  color?: string | undefined;
  /** Codes, such as 529. */
  mono?: boolean | undefined;
  /** A dashed edge, for a test or a draft. */
  dashed?: boolean | undefined;
  /** A longer form for the tooltip. Never the only place for a fact. */
  title?: string | undefined;
  /** What to do with long text. Defaults to "nowrap". */
  overflow?: "nowrap" | "wrap" | "cut" | undefined;
}

/** What state something is in, in words. */
export function StatusLabel(props: StatusLabelProps): ReactElement {
  return stub("StatusLabel", props, true);
}
