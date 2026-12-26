import {
  AppShell,
  IconBell,
  IconChart,
  IconLayout,
  IconList,
  IconSettings,
  type NavGroup,
  PergolaProvider,
} from "pergola";
import type { ReactNode } from "react";

const NAV: readonly NavGroup[] = [
  {
    title: "Watch",
    items: [
      { label: "Overview", href: "/", icon: <IconLayout /> },
      {
        label: "Alerts",
        href: "/alerts",
        icon: <IconBell />,
        badge: { kind: "count", count: 2, label: "2 need attention", tone: "danger" },
      },
      { label: "Watchlist", href: "/watchlist", icon: <IconList /> },
    ],
  },
  {
    title: "Manage",
    items: [
      { label: "Usage", href: "/usage", icon: <IconChart /> },
      { label: "Settings", href: "/settings", icon: <IconSettings /> },
    ],
  },
];

const THEME = { storageKey: "bench.theme", defaultChoice: "dark" } as const;

export function Shell({ now, children }: { now?: () => number; children: ReactNode }) {
  return (
    <PergolaProvider now={now} locale="en-US" timeZone="UTC" theme={THEME}>
      <AppShell brand="Lookout" nav={NAV} currentPath="/" version="v0.3.0">
        {children}
      </AppShell>
    </PergolaProvider>
  );
}
