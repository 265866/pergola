import type { ReactNode } from "react";

/** What README.md and LOADING.md take for granted: the app's own parts, data and names. */
export const OverviewIcon = () => <svg aria-hidden="true" />;
export const BellIcon = OverviewIcon;
export const usePath = () => "/";
export const updatedAt = Date.now();
export const reload = () => {};
export const items = ["example/tools"];

export function RouterLink({
  to,
  keepScroll,
  children,
  ...rest
}: {
  to: string;
  keepScroll: boolean;
  children?: ReactNode;
}) {
  return (
    <a href={to} data-router={keepScroll ? "keep" : "top"} {...rest}>
      {children}
    </a>
  );
}

export interface Overview {
  items: { id: number; name: string }[];
}
export const user = { id: "robin" };
/** The stand-in for a database. Each call gives new objects, as a real one does. */
export const readOverview = async (_: typeof user): Promise<Overview> => ({
  items: Array.from({ length: 20 }, (_, id) => ({ id, name: `example-${id}` })),
});
export const read = async () => readOverview(user);
