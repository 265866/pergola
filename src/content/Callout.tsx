import type { ReactElement, ReactNode, Ref } from "react";
import { stub } from "../lib/stub";
import type { Tone } from "../lib/types";

export interface CalloutProps {
  /** Its `focus()` works, so a refused action can move the reader to it. */
  ref?: Ref<HTMLDivElement> | undefined;
  /** Defaults to "info". */
  tone?: Tone | undefined;
  title?: ReactNode | undefined;
  /** Replaces the icon that goes with the tone. Null leaves it out. */
  icon?: ReactNode | undefined;
  /** Buttons or links. Beside the text when they fit, under it on a phone. */
  action?: ReactNode | undefined;
  /** "line" is one compact strip, for a stack of them or above a list. Defaults to "block". */
  look?: "block" | "line" | undefined;
  /** Fills it with the danger color, for something that cannot wait. */
  solid?: boolean | undefined;
  /**
   * How a screen reader hears it. "now" interrupts, "soon" waits, "off" is for text that is simply
   * on the page. Defaults to "now" for danger and "off" for the rest.
   */
  announce?: "now" | "soon" | "off" | undefined;
  /** Shows a close button. Without it, nothing can hide the message. */
  onDismiss?: (() => void) | undefined;
  children?: ReactNode | undefined;
}

/** A message on the page. Long codes wrap, and it never closes by itself. */
export function Callout(props: CalloutProps): ReactElement {
  return stub("Callout", props);
}
