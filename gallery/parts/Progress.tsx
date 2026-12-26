import { Meter, Progress } from "../../index";
import type { GalleryPage } from "../types";

export default {
  part: "Progress",
  states: [
    {
      name: "Progress",
      Demo: () => (
        <div className="g-column">
          <Progress label="Copying" value={3} max={8} valueText="3 of 8" />
          <Progress label="Starting" value={null} />
        </div>
      ),
    },
    {
      name: "Meter: high is bad, low is bad, unknown",
      Demo: () => (
        <div className="g-column">
          <Meter
            label="Disk"
            value={0.91}
            valueText="455 of 500 GB"
            thresholds={{ warning: 0.8, danger: 0.95 }}
            marker={{ value: 0.9, label: "alerts start here" }}
          />
          <Meter label="Requests left" value={0.08} thresholds={{ warning: 0.25, danger: 0.1 }} />
          <Meter label="Memory" value={null} />
        </div>
      ),
    },
    {
      name: "Meter with parts",
      Demo: () => (
        <div className="g-column">
          <Meter
            label="By kind"
            max={10}
            value={[
              { id: "a", label: "Repositories", value: 4, color: "var(--pg-series-1)" },
              { id: "b", label: "Models", value: 3, color: "var(--pg-series-2)" },
              { id: "c", label: "Blocked", value: 1, striped: true },
            ]}
          />
        </div>
      ),
    },
  ],
} satisfies GalleryPage;
