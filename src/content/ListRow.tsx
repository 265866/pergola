import type { ReactElement, ReactNode } from "react";
import { stub } from "../lib/stub";

export interface ListProps {
  /** Names the list for a screen reader. */
  label?: string | undefined;
  /** Draws its own frame, when it is not inside a `Section`. */
  framed?: boolean | undefined;
  /** `ListRow` elements. */
  children: ReactNode;
}

/** Rows with a line between them, in a real `<ul>`. */
export function List(props: ListProps): ReactElement {
  return stub("List", props);
}

export interface ListRowProps {
  id?: string | undefined;
  /** An icon, avatar, checkbox or picture. */
  start?: ReactNode | undefined;
  title: ReactNode;
  /** Right after the title: badges or a status. */
  tags?: ReactNode | undefined;
  /** Under the title. */
  detail?: ReactNode | undefined;
  /** At the end: a value, with an optional second line. On a phone it stays beside the title. */
  end?: ReactNode | undefined;
  endDetail?: ReactNode | undefined;
  /** Buttons, after `end`. They work even when the row is a link. */
  actions?: ReactNode | undefined;
  /** Makes the whole row one link, named by its title. */
  href?: string | undefined;
  /** With `href`: opens in a new tab. */
  external?: boolean | undefined;
  /** Shows a chevron, for a row that opens a page. */
  chevron?: boolean | undefined;
  /** Opens under the row. The title becomes the button that toggles it. */
  more?: ReactNode | undefined;
  open?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  /** A full-width line under the row, such as a bar or an error. */
  below?: ReactNode | undefined;
  selected?: boolean | undefined;
  /** Set aside. Its text keeps its contrast. */
  muted?: boolean | undefined;
  /** Just arrived. A tint marks it until this turns false. */
  fresh?: boolean | undefined;
}

export function ListRow(props: ListRowProps): ReactElement {
  return stub("ListRow", props);
}
