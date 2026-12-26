import { Keys, ShortcutSheet } from "../../index";
import type { GalleryPage } from "../types";

export default {
  part: "ShortcutSheet",
  states: [
    {
      name: "Keys",
      Demo: () => (
        <div className="g-row">
          <Keys keys="Mod+b" />
          <Keys keys="g o" />
        </div>
      ),
    },
    {
      name: "Open",
      solo: true,
      Demo: () => (
        <ShortcutSheet
          open
          onClose={() => {}}
          shortcuts={[
            { keys: "/", label: "Search", group: "Page" },
            { keys: ["j", "ArrowDown"], label: "Next row", group: "Page" },
            { keys: "g o", label: "Go to Overview", group: "Go to" },
          ]}
        />
      ),
    },
  ],
} satisfies GalleryPage;
