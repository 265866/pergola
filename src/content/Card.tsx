import type { ReactElement, ReactNode } from "react";
import { stub } from "../lib/stub";
import type { HeadingLevel } from "../lib/types";

export interface CardProps {
  /** Defaults to "section". Use "div" for a card that needs no name. */
  as?: "section" | "article" | "div" | undefined;
  title?: ReactNode | undefined;
  /** Defaults to 3. */
  headingLevel?: HeadingLevel | undefined;
  icon?: ReactNode | undefined;
  /** Under the title, in the code font when `monoSubtitle` is set. */
  subtitle?: ReactNode | undefined;
  monoSubtitle?: boolean | undefined;
  /** Status or buttons at the end of the title's line. */
  end?: ReactNode | undefined;
  footer?: ReactNode | undefined;
  /** "none" lets a table or a list reach the edges. Defaults to "normal". */
  padding?: "normal" | "none" | undefined;
  /** Lifts it off the page, for a card that sits over others. */
  raised?: boolean | undefined;
  /** Drops the side borders on a phone, for code that needs the width. */
  bleed?: boolean | undefined;
  /** Makes the whole card one link, named by its title. Buttons inside still work. */
  href?: string | undefined;
  busy?: boolean | undefined;
  "aria-label"?: string | undefined;
  id?: string | undefined;
  className?: string | undefined;
  children?: ReactNode | undefined;
}

/** A framed surface with its title inside. For a titled block of a page, use `Section`. */
export function Card(props: CardProps): ReactElement {
  return stub("Card", props);
}
