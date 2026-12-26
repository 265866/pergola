import { ConfirmDialog } from "../../index";
import type { GalleryPage } from "../types";

export default {
  part: "ConfirmDialog",
  states: [
    {
      name: "Danger, with facts",
      solo: true,
      Demo: () => (
        <ConfirmDialog
          open
          onResult={() => {}}
          title="Delete the staging key?"
          body="Anything that uses it stops working at once."
          facts={[{ label: "Last used", value: "2 min ago" }]}
          tone="danger"
          action="Delete key"
        />
      ),
    },
    {
      name: "Old and new values",
      solo: true,
      Demo: () => (
        <ConfirmDialog
          open
          onResult={() => {}}
          title="Save 2 changes?"
          changes={[
            { label: "Check every", from: "60 min", to: "30 min" },
            { label: "Keep copies for", from: "30 days", to: "90 days" },
          ]}
          action="Save changes"
        />
      ),
    },
  ],
} satisfies GalleryPage;
