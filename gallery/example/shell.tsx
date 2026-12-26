import type { ReactNode } from "react";
import {
  AppShell,
  type AppShellProps,
  IconBell,
  IconBox,
  IconChart,
  IconDatabase,
  IconLayout,
  IconList,
  IconServer,
  IconSettings,
  type NavGroup,
  type NavItem,
  Page,
  type PageProps,
  Section,
} from "../../index";

const overview: NavItem = {
  label: "Overview",
  href: "/",
  icon: <IconLayout />,
  matches: ["/items"],
};
const alerts: NavItem = {
  label: "Alerts",
  href: "/alerts",
  icon: <IconBell />,
  badge: { kind: "count", count: 2, label: "2 need attention", tone: "danger" },
};
const watchlist: NavItem = { label: "Watchlist", href: "/watchlist", icon: <IconList /> };
const settings: NavItem = { label: "Settings", href: "/settings", icon: <IconSettings /> };

/** Four links, so a phone gets the bottom bar. */
export const SHORT_NAV: readonly NavGroup[] = [
  { title: "Watch", items: [overview, alerts, watchlist] },
  { title: "Manage", items: [settings] },
];

/** Seven links, so a phone gets the slide-out menu. */
export const LONG_NAV: readonly NavGroup[] = [
  { title: "Watch", items: [overview, alerts, watchlist] },
  {
    title: "Server",
    items: [
      { label: "Copies", href: "/copies", icon: <IconBox /> },
      {
        label: "Storage",
        href: "/storage",
        icon: <IconDatabase />,
        badge: { kind: "alert", label: "almost full" },
      },
      {
        label: "Workers",
        href: "/workers",
        icon: <IconServer />,
        badge: { kind: "dot", tone: "ok", label: "all running", text: "3/3" },
      },
      { label: "Usage", href: "/usage", icon: <IconChart /> },
      settings,
    ],
  },
];

export function ExampleShell({ children, ...rest }: Partial<AppShellProps>): ReactNode {
  return (
    <AppShell brand="Lookout" nav={SHORT_NAV} currentPath="/" version="v0.3.0" {...rest}>
      {children}
    </AppShell>
  );
}

/** A page with plain content, for showing the frame by itself. */
export function PlainPage(props: Partial<PageProps>): ReactNode {
  return (
    <Page
      title="Overview"
      onRefresh={() => {}}
      headline={<h1 className="pg-section-title">Everything is up</h1>}
      {...props}
    >
      <Section title="Watched items" count={6} frame="padded">
        <p className="g-text">The frame is what this page shows. Its content is only a filler.</p>
      </Section>
      <Section title="Activity" loading />
    </Page>
  );
}
