import { StatusDot } from "../../index";
import type { GalleryPage } from "../types";

export default {
  part: "StatusDot",
  states: (["sm", "md"] as const).map((size) => ({
    name: `Tones, ring, halo, pulse and a color of the app's own, ${size === "sm" ? "6px" : "8px"}`,
    Demo: () => (
      <div className="g-row">
        <StatusDot size={size} tone="ok" label="up" />
        <StatusDot size={size} tone="warning" label="failing" />
        <StatusDot size={size} tone="danger" label="stopped" />
        <StatusDot size={size} tone="info" label="waiting" />
        <StatusDot size={size} label="paused" />
        <StatusDot size={size} shape="ring" label="unknown" />
        <StatusDot size={size} tone="danger" shape="halo" label="down" />
        <StatusDot size={size} tone="info" pulse label="copying" />
        <StatusDot size={size} color="var(--pg-series-3)" label="games" />
      </div>
    ),
  })),
} satisfies GalleryPage;
