import { notBuilt } from "../lib/stub";

/** Text, or something that produces it. A promise is allowed, and the write still starts in the click. */
export type CopySource = string | (() => string | Promise<string>);

export interface UseClipboard {
  /** "copied" and "failed" last two seconds. */
  state: "idle" | "copied" | "failed";
  /** Copies. Resolves to whether it worked, and never claims success it cannot confirm. */
  copy: (source: CopySource) => Promise<boolean>;
  reset: () => void;
}

/**
 * Copies text. It also works on plain HTTP, where the browser has no clipboard API, and inside a
 * dialog. Focus stays where it was.
 */
export function useClipboard(): UseClipboard {
  return notBuilt("useClipboard");
}

/** The same outside React. Call it straight from a click. */
export function copyText(source: CopySource): Promise<boolean> {
  return notBuilt("copyText", source);
}
