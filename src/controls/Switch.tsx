import type { ReactElement, ReactNode } from "react";
import { stub } from "../lib/stub";
import type { ControlSize } from "../lib/types";

export interface SwitchProps {
  checked: boolean;
  /** Asks for the change. The switch moves only when `checked` does. */
  onChange: (checked: boolean) => void;
  label: string;
  hideLabel?: boolean | undefined;
  /** Which side of the switch the label is on. Defaults to "end". */
  labelSide?: "start" | "end" | undefined;
  description?: ReactNode | undefined;
  /** 28 by 16 and 40 by 22. Defaults to "md". */
  size?: ControlSize | undefined;
  /** The change is being saved. It ignores clicks and keeps focus. */
  busy?: boolean | undefined;
  /** Why the last change failed. */
  error?: ReactNode | undefined;
  /** Cannot be changed. It still reads as on or off, and the reason is written under it. */
  lockedReason?: string | undefined;
  /** What on and off mean, written beside it, such as "Paused" and "Running". */
  stateText?: { on: string; off: string } | undefined;
}

/** Turns one thing on or off at once. Space and Enter both work. */
export function Switch(props: SwitchProps): ReactElement {
  return stub("Switch", props);
}
