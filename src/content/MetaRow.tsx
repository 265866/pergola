import type { ReactElement, ReactNode } from "react";
import { stub } from "../lib/stub";

export interface MetaRowProps {
  /** Text, links, times or badges. Null children are skipped. */
  children: ReactNode;
  className?: string | undefined;
}

/** Facts on one line with a dot between them. The dot never starts or ends a wrapped line. */
export function MetaRow(props: MetaRowProps): ReactElement {
  return stub("MetaRow", props);
}
