import type { ReactElement } from "react";
import { stub } from "../lib/stub";
import type { Tone } from "../lib/types";

export interface StatusDotProps {
  tone?: Tone | undefined;
  /** A color of the app's own, such as a network's. It replaces the tone. */
  color?: string | undefined;
  /** What it means, when no words beside it say so. Without one it is hidden from screen readers. */
  label?: string | undefined;
  /** "ring" is hollow, for unknown. "halo" adds a glow, for something down. Defaults to "solid". */
  shape?: "solid" | "ring" | "halo" | undefined;
  /** Beats slowly, for something running now. */
  pulse?: boolean | undefined;
  /** 6 or 8px. Defaults to "sm". */
  size?: "sm" | "md" | undefined;
}

/** A dot of color beside words, or alone with a label. */
export function StatusDot(props: StatusDotProps): ReactElement {
  return stub("StatusDot", props, true);
}
