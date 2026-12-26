import { StatusDot } from "../../index";
import type { GalleryPage } from "../types";

export default {
  part: "StatusDot",
  states: [
    {
      name: "Tones",
      Demo: () => (
        <div className="g-row">
          <StatusDot tone="ok" label="up" />
          <StatusDot tone="warning" label="failing" />
          <StatusDot tone="danger" shape="halo" label="down" />
          <StatusDot tone="neutral" shape="ring" label="unknown" />
          <StatusDot tone="info" pulse label="copying" />
        </div>
      ),
    },
    {
      name: "A color of the app's own",
      Demo: () => <StatusDot color="var(--pg-series-3)" size="md" />,
    },
  ],
} satisfies GalleryPage;
