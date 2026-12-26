import { ExampleShell, LONG_NAV, PlainPage } from "../example/shell";
import type { GalleryPage } from "../types";

export default {
  part: "Sidebar",
  states: [
    {
      name: "Groups and badges",
      solo: true,
      Demo: () => (
        <ExampleShell nav={LONG_NAV} currentPath="/items/7">
          <PlainPage />
        </ExampleShell>
      ),
    },
    {
      name: "Collapsed",
      solo: true,
      Demo: () => (
        <ExampleShell nav={LONG_NAV} defaultCollapsed collapsedKey="gallery.collapsed">
          <PlainPage />
        </ExampleShell>
      ),
    },
    {
      name: "Pages under a link",
      solo: true,
      Demo: () => (
        <ExampleShell
          currentPath="/plugins/mail"
          nav={[
            { label: "Overview", href: "/" },
            {
              label: "Plugins",
              href: "/plugins",
              items: [
                { label: "Mail", href: "/plugins/mail" },
                { label: "Calendar", href: "/plugins/calendar" },
              ],
            },
          ]}
        >
          <PlainPage title="Mail" />
        </ExampleShell>
      ),
    },
    {
      name: "Collapsed, without icons",
      solo: true,
      Demo: () => (
        <ExampleShell
          defaultCollapsed
          collapsedKey="gallery.no-icons"
          currentPath="/servers/north"
          nav={[
            { label: "Servers", href: "/servers" },
            {
              title: "Servers",
              items: [
                {
                  label: "North",
                  href: "/servers/north",
                  badge: { kind: "dot", tone: "ok", label: "up" },
                },
                {
                  label: "South",
                  href: "/servers/south",
                  badge: { kind: "dot", tone: "danger", label: "down" },
                },
              ],
            },
          ]}
        >
          <PlainPage title="North" />
        </ExampleShell>
      ),
    },
  ],
} satisfies GalleryPage;
