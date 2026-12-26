import { createContext, type ReactNode, useContext } from "react";

export interface AppShellState {
  /** The sidebar is only icons. Always false inside the phone drawer. */
  collapsed: boolean;
  setCollapsed: (collapsed: boolean) => void;
  /** The phone drawer that holds the sidebar. */
  menuOpen: boolean;
  setMenuOpen: (open: boolean) => void;
}

export interface AppShellInternals extends AppShellState {
  appName: string;
  /** The phone strip has a button that opens the drawer. */
  hasMenuButton: boolean;
  attention: number;
  phoneStatus: ReactNode;
  setBarHidden: (hidden: boolean) => void;
}

export const AppShellContext = createContext<AppShellInternals | null>(null);

/** The frame's state, for a button of the app's own that opens the drawer or folds the sidebar. */
export function useAppShell(): AppShellState {
  const shell = useContext(AppShellContext);
  if (shell === null) throw new Error("pergola: useAppShell() needs an AppShell around it");
  const { collapsed, setCollapsed, menuOpen, setMenuOpen } = shell;
  return { collapsed, setCollapsed, menuOpen, setMenuOpen };
}
