import type { CSSProperties, ReactElement } from "react";
import type { Tone } from "../lib/types";
import { useText } from "../provider/text";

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
export function StatusDot({
  tone = "neutral",
  color,
  label,
  shape = "solid",
  pulse = false,
  size = "sm",
}: StatusDotProps): ReactElement {
  const text = useText();
  const meaning =
    label === undefined ? { "aria-hidden": true } : { role: "img", "aria-label": text(label) };
  return (
    <span
      {...meaning}
      className="pg-dot"
      data-tone={tone}
      data-shape={shape}
      data-size={size}
      data-pulse={pulse || undefined}
      style={color === undefined ? undefined : ({ "--pg-tone": color } as CSSProperties)}
    />
  );
}
