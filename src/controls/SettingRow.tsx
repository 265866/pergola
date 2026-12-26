import type { ReactElement, ReactNode } from "react";
import { stub } from "../lib/stub";

export interface SettingRowProps {
  label: string;
  description?: ReactNode | undefined;
  /** A short state after the label, such as "Default" or "Overridden". */
  tag?: ReactNode | undefined;
  /** "saved" shows for 2.5 seconds after it is set. */
  state?: "idle" | "saving" | "saved" | undefined;
  error?: ReactNode | undefined;
  /** Goes back to the default. Shows a small button. */
  onReset?: (() => void) | undefined;
  /** An id for a link to this setting. */
  anchor?: string | undefined;
  /** The control, or a plain value for a fact that cannot change. It is wired to the label. */
  children: ReactNode;
}

/** One setting on a line: words at the start, control at the end. It stacks on a phone. */
export function SettingRow(props: SettingRowProps): ReactElement {
  return stub("SettingRow", props);
}
