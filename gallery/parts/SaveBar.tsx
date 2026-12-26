import { SaveBar } from "../../index";
import type { GalleryPage } from "../types";

export default {
  part: "SaveBar",
  states: [
    {
      name: "In a card",
      Demo: () => <SaveBar open placement="inline" status="Saved a minute ago" onSave={() => {}} />,
    },
    {
      name: "On the page",
      solo: true,
      Demo: () => (
        <SaveBar open status="3 unsaved changes" onSave={() => {}} onDiscard={() => {}} />
      ),
    },
    {
      name: "Failed",
      solo: true,
      Demo: () => (
        <SaveBar
          open
          status="3 unsaved changes"
          error="The server did not answer."
          onRetry={() => {}}
          onSave={() => {}}
          onDiscard={() => {}}
        />
      ),
    },
  ],
} satisfies GalleryPage;
