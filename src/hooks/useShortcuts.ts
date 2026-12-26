import { notBuilt } from "../lib/stub";

export interface Shortcut {
  /**
   * One key ("/", "?", "j", "Escape"), two in a row ("g o"), or a combination ("Mod+k"). Mod is
   * Command on a Mac and Control elsewhere. Several alternatives go in an array.
   */
  keys: string | readonly string[];
  /** What it does, for the shortcut sheet. */
  label: string;
  /** A heading in the shortcut sheet. */
  group?: string | undefined;
  /** Runs it. Returning false lets the browser handle the key after all. */
  run: (event: KeyboardEvent) => unknown;
  /** Also works while a text field has focus. Defaults to false. */
  whileTyping?: boolean | undefined;
  /** Also works while a dialog or menu is open. Defaults to false. */
  whileLayerOpen?: boolean | undefined;
}

/**
 * Listens for shortcuts while the part is mounted, and lists them for the `ShortcutSheet`. When two
 * parts claim a key, the one mounted last gets it. An element with `data-pg-keys="own"` keeps every
 * key typed inside it.
 */
export function useShortcuts(shortcuts: readonly Shortcut[], enabled = true): void {
  notBuilt("useShortcuts", shortcuts, enabled);
}

/** Every shortcut that is active now, for the sheet. */
export function useShortcutList(): readonly Shortcut[] {
  notBuilt("useShortcutList");
}
