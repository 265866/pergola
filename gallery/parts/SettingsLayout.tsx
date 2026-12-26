import {
  IconBell,
  type NavGroup,
  Page,
  Section,
  SettingRow,
  SettingsLayout,
  Switch,
} from "../../index";
import { ExampleShell } from "../example/shell";
import type { GalleryPage } from "../types";

const SECTIONS: readonly NavGroup[] = [
  {
    title: "This site",
    items: [
      { label: "Appearance", href: "/settings/appearance" },
      {
        label: "Alerts",
        href: "/settings/alerts",
        badge: { kind: "count", count: 1, label: "1 not saved", tone: "warning" },
      },
      { label: "Data", href: "/settings/data" },
    ],
  },
  {
    title: "Server",
    items: [
      {
        label: "Storage",
        href: "/settings/storage",
        items: [{ label: "Old copies", href: "/settings/storage/old" }],
      },
      { label: "Workers", href: "/settings/workers" },
      { label: "Network activity", href: "/settings/network" },
    ],
  },
];

const alerts = (
  <Section title="Alerts" icon={<IconBell size={14} />} frame="padded">
    <SettingRow label="Send alerts" description="By email, at most once an hour.">
      <Switch label="Send alerts" hideLabel checked onChange={() => {}} />
    </SettingRow>
  </Section>
);

const card = (title: string, text: string) => (
  <Section title={title} frame="padded">
    <p className="g-text">{text}</p>
  </Section>
);

export default {
  part: "SettingsLayout",
  states: [
    {
      name: "Pages in two groups",
      Demo: () => (
        <SettingsLayout currentPath="/settings/alerts" sections={SECTIONS}>
          {alerts}
        </SettingsLayout>
      ),
    },
    { name: "One page", Demo: () => <SettingsLayout>{alerts}</SettingsLayout> },
    {
      name: "Cards",
      Demo: () => (
        <SettingsLayout content="cards">
          {card("Checks", "How often each item is checked.")}
          {card("Copies", "How many copies to keep, and where they go when there are too many.")}
          {card("Workers", "How many run at once.")}
        </SettingsLayout>
      ),
    },
    {
      name: "In a page",
      solo: true,
      Demo: () => (
        <ExampleShell currentPath="/settings/alerts">
          <Page title="Settings">
            <SettingsLayout currentPath="/settings/alerts" sections={SECTIONS}>
              {alerts}
              {card("Quiet hours", "No alerts between these times, except for what cannot wait.")}
            </SettingsLayout>
          </Page>
        </ExampleShell>
      ),
    },
  ],
} satisfies GalleryPage;
