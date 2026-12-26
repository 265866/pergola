import { Section, SettingRow, SettingsLayout, Switch } from "../../index";
import type { GalleryPage } from "../types";

export default {
  part: "SettingsLayout",
  states: [
    {
      name: "Pages in two groups",
      Demo: () => (
        <SettingsLayout
          currentPath="/settings/alerts"
          sections={[
            {
              title: "This site",
              items: [
                { label: "Appearance", href: "/settings/appearance" },
                { label: "Alerts", href: "/settings/alerts" },
              ],
            },
            { title: "Server", items: [{ label: "Storage", href: "/settings/storage" }] },
          ]}
        >
          <Section title="Alerts">
            <SettingRow label="Send alerts" description="By email, at most once an hour.">
              <Switch label="Send alerts" hideLabel checked onChange={() => {}} />
            </SettingRow>
          </Section>
        </SettingsLayout>
      ),
    },
  ],
} satisfies GalleryPage;
