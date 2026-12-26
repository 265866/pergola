import {
  CopyButton,
  KeyValue,
  type KeyValueProps,
  KeyValueRow,
  LinkButton,
  Page,
  Section,
} from "../../index";
import { ExampleShell } from "../example/shell";
import type { GalleryPage } from "../types";

const Facts = (props: Omit<KeyValueProps, "children">) => (
  <KeyValue label="Item" {...props}>
    <KeyValueRow label="Kind">Repository</KeyValueRow>
    <KeyValueRow label="Id" mono action={<CopyButton value="it_01hq8z6y4f7m" size="sm" />}>
      it_01hq8z6y4f7m
    </KeyValueRow>
    <KeyValueRow label="Status" tone="warning">
      Failing
    </KeyValueRow>
    <KeyValueRow label="Copied from">
      <LinkButton variant="link" href="#source">
        example.com
      </LinkButton>
    </KeyValueRow>
    <KeyValueRow label="Note" />
    <KeyValueRow label="Retries">{0}</KeyValueRow>
    <KeyValueRow label="Key" mono wide>
      3a91c204be7f3a91c204be7f3a91c204be7f3a91c204be7f3a91c204be7f3a91c204be7f3a91c204be7f3a91c204be7f
    </KeyValueRow>
    <KeyValueRow label="Size" strong note="compressed">
      20.8 MB
    </KeyValueRow>
  </KeyValue>
);

export default {
  part: "KeyValue",
  states: [
    { name: "Rows", Demo: () => <Facts /> },
    { name: "Rows, with lines", Demo: () => <Facts divided /> },
    { name: "Grid", Demo: () => <Facts layout="grid" /> },
    {
      name: "Ends, for a receipt",
      Demo: () => (
        <div className="g-column">
          <KeyValue layout="ends" divided label="Receipt">
            <KeyValueRow label="Two notebooks with a very long description that wraps">
              $18.00
            </KeyValueRow>
            <KeyValueRow label="Shipping">$4.20</KeyValueRow>
            <KeyValueRow label="Total" strong note="paid by card">
              $22.20
            </KeyValueRow>
          </KeyValue>
        </div>
      ),
    },
    {
      name: "On a page",
      solo: true,
      Demo: () => (
        <ExampleShell>
          <Page title="Item" headline={<h1 className="pg-section-title">example/tools</h1>}>
            <Section title="Facts" frame="padded">
              <Facts />
            </Section>
          </Page>
        </ExampleShell>
      ),
    },
  ],
} satisfies GalleryPage;
