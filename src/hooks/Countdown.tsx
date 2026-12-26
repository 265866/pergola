import type { ReactElement } from "react";
import { stub } from "../lib/stub";
import type { Moment, Tone } from "../lib/types";

export interface CountdownProps {
  to: Moment;
  /** What is being waited for. Read out with the time. */
  label: string;
  /** "clock" is "2:05". "words" is "2h 58m". Defaults to "clock" under an hour. */
  style?: "clock" | "words" | undefined;
  /** Turns amber with this much left, in milliseconds. */
  warnAt?: number | undefined;
  /** Turns red with this much left, in milliseconds. */
  dangerAt?: number | undefined;
  /** Shown once the time has passed. Defaults to the "expired" label. */
  expired?: string | undefined;
  /** The app's own verdict, for a deadline its server or a chain decides. Replaces the colors. */
  status?: { tone: Tone; text: string } | undefined;
  /** Measures against this instead of the shared clock. */
  now?: number | undefined;
  className?: string | undefined;
}

/** Time left until a moment. It is a `timer`, so a screen reader does not read every second. */
export function Countdown(props: CountdownProps): ReactElement {
  return stub("Countdown", props, true);
}
