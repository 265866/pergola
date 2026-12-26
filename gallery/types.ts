import type { ComponentType } from "react";

export interface GalleryState {
  /** Says what the state is: "Busy", "Error over old data". */
  name: string;
  /** Draws it. It is a component, so it may use hooks. */
  Demo: ComponentType;
  /** Gets a page and screenshots of its own, for a dialog, a menu or a whole frame. */
  solo?: boolean | undefined;
}

export interface GalleryPage {
  /** The part's slug, and this file's name. */
  part: string;
  states: readonly GalleryState[];
}
