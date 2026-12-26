import type { ReactElement, ReactNode, Ref } from "react";
import { stub } from "../lib/stub";
import type { ActionItem } from "../lib/types";

export interface PageAction extends ActionItem {
  /** The page's one main button. It stays on phones, and the rest move into a menu. */
  primary?: boolean | undefined;
  /** Stays beside the main button on phones too. At most two. */
  keep?: boolean | undefined;
}

export interface PageHeaderProps {
  /** Focus can move to the title, such as after the thing it was on has gone. */
  ref?: Ref<HTMLHeadingElement> | undefined;
  title: ReactNode;
  icon?: ReactNode | undefined;
  /** How many there are, muted after the title. */
  count?: number | string | undefined;
  /** One `StatusLabel` after the title. */
  status?: ReactNode | undefined;
  /** One line of facts. A `MetaRow`, or text. */
  meta?: ReactNode | undefined;
  actions?: readonly PageAction[] | undefined;
  /** Something other than buttons at the end, such as a countdown or a search field. */
  end?: ReactNode | undefined;
  /** Defaults to 1. */
  headingLevel?: 1 | 2 | undefined;
}

/**
 * The page's title, one line of facts and its actions. `Page` draws it, so an app needs it only for
 * a page of its own shape.
 */
export function PageHeader(props: PageHeaderProps): ReactElement {
  return stub("PageHeader", props);
}
