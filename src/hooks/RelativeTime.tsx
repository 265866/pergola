import type { ReactElement } from "react";
import { stub } from "../lib/stub";
import type { Moment } from "../lib/types";
import type { DateStyle } from "./format";

export interface RelativeTimeProps {
  /** Past or future. Null shows `fallback`. */
  at: Moment | null | undefined;
  /** "long" is "5 min ago". "bare" is "5 min". Defaults to "long". */
  style?: "long" | "bare" | undefined;
  /** Shown for null. Defaults to the "never" label. */
  fallback?: string | undefined;
  /** Written before the time, such as "Checked". */
  prefix?: string | undefined;
  /** Beyond this age in milliseconds it shows the date instead. Defaults to 7 days. */
  dateAfter?: number | false | undefined;
  /** Writes the exact time beside the age, for a deadline or a log. */
  exact?: DateStyle | undefined;
  /** Says what the time means, in front of the full time in the tooltip: "Last seen". */
  titlePrefix?: string | undefined;
  /** Measures against this instead of the shared clock, such as when the message was sent. */
  now?: number | undefined;
  className?: string | undefined;
}

/** A `<time>` that keeps up with the shared clock and holds the full date in its tooltip. */
export function RelativeTime(props: RelativeTimeProps): ReactElement {
  return stub("RelativeTime", props, true);
}
