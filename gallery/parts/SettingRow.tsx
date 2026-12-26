import { useState } from "react";
import {
  NumberField,
  Section,
  SegmentedControl,
  Select,
  SettingRow,
  type SettingRowProps,
  Switch,
  TextField,
} from "../../index";
import type { GalleryPage } from "../types";

function Saves() {
  const [text, setText] = useState("60");
  const [saved, setSaved] = useState("60");
  const [state, setState] = useState<SettingRowProps["state"]>("idle");
  return (
    <SettingRow label="Check every" state={state} description="Press Enter to save.">
      <NumberField
        value={text}
        onValueChange={setText}
        savedValue={saved}
        unit="minutes"
        min={5}
        integer
        onCommit={(number) => {
          setState("saving");
          setTimeout(() => {
            setSaved(String(number));
            setState("saved");
          }, 200);
        }}
      />
    </SettingRow>
  );
}

export default {
  part: "SettingRow",
  states: [
    {
      name: "Saving, failed, tagged, and a fact",
      Demo: () => (
        <Section title="Checks">
          <Saves />
          <SettingRow label="Send alerts" description="By email." state="saving">
            <Switch label="Send alerts" hideLabel checked onChange={() => {}} />
          </SettingRow>
          <SettingRow
            label="Keep copies for"
            error="The server refused it."
            tag="Edited"
            onReset={() => {}}
          >
            <NumberField value="0" onValueChange={() => {}} unit="days" />
          </SettingRow>
          <SettingRow label="Folder">/srv/copies</SettingRow>
        </Section>
      ),
    },
    {
      name: "Fields of 160, 280 and 440px",
      Demo: () => (
        <Section title="Storage">
          <SettingRow label="Region" controlWidth="sm">
            <TextField mono value="us-west" onValueChange={() => {}} />
          </SettingRow>
          <SettingRow label="Bucket" controlWidth="md">
            <TextField mono value="example-copies-of-everything" onValueChange={() => {}} />
          </SettingRow>
          <SettingRow label="Address" description="Where the copies are kept." controlWidth="lg">
            <TextField mono value="https://storage.us-west.example.com" onValueChange={() => {}} />
          </SettingRow>
        </Section>
      ),
    },
    {
      name: "Other controls, and long text",
      Demo: () => (
        <Section title="Copies">
          <SettingRow label="What to copy">
            <SegmentedControl
              label="What to copy"
              value="code"
              options={[
                { value: "code", label: "Code" },
                { value: "all", label: "Everything" },
              ]}
            />
          </SettingRow>
          <SettingRow label="Server" tag="Default">
            <Select
              value="one"
              onChange={() => {}}
              options={[
                { value: "one", label: "Server one" },
                { value: "two", label: "Server two" },
              ]}
            />
          </SettingRow>
          <SettingRow
            label="Where the copies of a repository go when its first server cannot be reached"
            description="/srv/copies/a-folder-with-a-very-long-name-that-never-breaks-anywhere-at-all"
          >
            <TextField mono value="/srv/other-copies" onValueChange={() => {}} />
          </SettingRow>
          <SettingRow label="Used now">
            /srv/copies/a-folder-with-a-very-long-name-that-never-breaks-anywhere-at-all
          </SettingRow>
        </Section>
      ),
    },
  ],
} satisfies GalleryPage;
