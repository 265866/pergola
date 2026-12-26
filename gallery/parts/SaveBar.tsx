import { type ReactNode, useState } from "react";
import { Card, FormField, Page, SaveBar, type SaveBarProps, Section, TextField } from "../../index";
import { ExampleShell } from "../example/shell";
import type { GalleryPage } from "../types";

function Settings({ lines = 0, ...bar }: Partial<SaveBarProps> & { lines?: number }) {
  const [name, setName] = useState("lookout");
  const [saved, setSaved] = useState("tower");
  return (
    <ExampleShell currentPath="/settings">
      <Page title="Settings">
        <Section title="Name" frame="padded">
          <FormField label="Name" width="md">
            <TextField value={name} onValueChange={setName} />
          </FormField>
          {Array.from({ length: lines }, (_, line) => (
            <p className="g-text" key={line.toString()}>
              Line {line + 1}
            </p>
          ))}
        </Section>
        <SaveBar
          open={name !== saved}
          status={name === saved ? "0 unsaved changes" : "1 unsaved change"}
          onSave={() => setSaved(name)}
          onDiscard={() => setName(saved)}
          {...bar}
        />
      </Page>
    </ExampleShell>
  );
}

const page = (name: string, node: ReactNode) => ({ name, solo: true, Demo: () => node });

export default {
  part: "SaveBar",
  states: [
    {
      name: "In a card",
      Demo: () => (
        <Card title="Storage">
          <SaveBar open placement="inline" status="Saved a minute ago" onSave={() => {}} />
        </Card>
      ),
    },
    page("On a short page", <Settings />),
    page("On a long page", <Settings lines={60} />),
    page("Saving", <Settings busy />),
    page("Blocked", <Settings disabledReason="Give it a name first." />),
    page("Failed", <Settings error="The server did not answer." onRetry={() => {}} />),
  ],
} satisfies GalleryPage;
