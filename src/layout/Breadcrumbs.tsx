import type { ReactElement } from "react";
import { stub } from "../lib/stub";

export interface Crumb {
  label: string;
  /** Left out on the last one, which is the page itself. */
  href?: string | undefined;
}

export interface BreadcrumbsProps {
  items: readonly Crumb[];
  /** "path" writes a file path in the code font, with slashes. Defaults to "page". */
  look?: "page" | "path" | undefined;
  /** Shows a button that copies the path. */
  copy?: string | undefined;
}

/** Where the page is, from the top down. The last one gives way first when space runs out. */
export function Breadcrumbs(props: BreadcrumbsProps): ReactElement {
  return stub("Breadcrumbs", props, true);
}
