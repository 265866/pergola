import { NumberField, Section, SettingRow, Switch } from "../../index";
import type { GalleryPage } from "../types";

export default {
  part: "SettingRow",
  states: [
    {
      name: "Saved, saving, failed, and a fact",
      Demo: () => (
        <Section title="Checks">
          <SettingRow label="Check every" state="saved" tag="Default">
            <NumberField value="60" onValueChange={() => {}} unit="minutes" />
          </SettingRow>
          <SettingRow label="Send alerts" description="By email." state="saving">
            <Switch label="Send alerts" hideLabel checked onChange={() => {}} />
          </SettingRow>
          <SettingRow label="Keep copies for" error="The server refused it." onReset={() => {}}>
            <NumberField value="0" onValueChange={() => {}} unit="days" />
          </SettingRow>
          <SettingRow label="Folder">/srv/copies</SettingRow>
        </Section>
      ),
    },
  ],
} satisfies GalleryPage;
