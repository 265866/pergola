import { CopyButton, KeyValue, KeyValueRow } from "../../index";
import type { GalleryPage } from "../types";

export default {
  part: "KeyValue",
  states: (["rows", "grid", "ends"] as const).map((layout) => ({
    name: `Layout: ${layout}`,
    Demo: () => (
      <KeyValue layout={layout} label="Item">
        <KeyValueRow label="Kind">Repository</KeyValueRow>
        <KeyValueRow label="Id" mono action={<CopyButton value="it_01hq8z6y4f7m" />}>
          it_01hq8z6y4f7m
        </KeyValueRow>
        <KeyValueRow label="Note" />
        <KeyValueRow label="Size" strong note="compressed">
          20.8 MB
        </KeyValueRow>
      </KeyValue>
    ),
  })),
} satisfies GalleryPage;
