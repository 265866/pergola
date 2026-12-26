import type { ReactElement, ReactNode } from "react";
import { stub } from "../lib/stub";
import type { Tone } from "../lib/types";

export interface BadgeProps {
  children: ReactNode;
  icon?: ReactNode | undefined;
  /** Defaults to "neutral". For a state that can go wrong, use `StatusLabel`. */
  tone?: Tone | undefined;
  /** A color of the app's own, for a category. It tints the border and the icon, not the words. */
  color?: string | undefined;
  outline?: boolean | undefined;
  mono?: boolean | undefined;
  title?: string | undefined;
  /** Makes it a link. */
  href?: string | undefined;
  /** Makes it a toggle, such as a filter. */
  pressed?: boolean | undefined;
  onPressedChange?: ((pressed: boolean) => void) | undefined;
}

/** A small tag for a fact about something: "latest", "draft", "private". */
export function Badge(props: BadgeProps): ReactElement {
  return stub("Badge", props, true);
}
