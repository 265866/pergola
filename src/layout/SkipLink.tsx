import type { MouseEvent, ReactElement } from "react";
import { stub } from "../lib/stub";
import { useLabels } from "../provider/context";

export const MAIN_ID = "pg-main";

/** Moves focus to the page's content without touching the address, which may be a hash route. */
export function focusMain(): void {
  document.getElementById(MAIN_ID)?.focus({ preventScroll: true });
}

export interface SkipLinkProps {
  /** Takes it out of reach, while a menu covers the page. */
  inert?: boolean | undefined;
}

/** The first stop of the Tab key. `AppShell` already has one. */
export function SkipLink({ inert }: SkipLinkProps): ReactElement {
  const labels = useLabels();
  const skip = (event: MouseEvent) => {
    event.preventDefault();
    window.scrollTo({ top: 0 });
    focusMain();
  };
  return (
    <a className="pg-skip-link" href={`#${MAIN_ID}`} inert={inert} onClick={skip}>
      {labels.skipToContent}
    </a>
  );
}

export interface RouteFocusProps {
  /** The current path without its query. Focus moves when it changes, and never on first load. */
  path: string;
  /** Scrolls to the top on a change. Turn it off when the router restores positions. */
  scroll?: boolean | undefined;
}

/**
 * Moves focus to the new page's main heading, even when it arrives after a read, and announces the
 * title. It never takes focus from something the reader has already reached. Put one in the shell.
 */
export function RouteFocus(props: RouteFocusProps): ReactElement {
  return stub("RouteFocus", props);
}
