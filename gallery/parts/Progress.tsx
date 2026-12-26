import { Meter, Progress } from "../../index";
import type { GalleryPage } from "../types";

export default {
  part: "Progress",
  states: [
    {
      name: "Progress in three sizes, then one that nobody can measure",
      Demo: () => (
        <div className="g-column">
          <Progress label="Copying" size="sm" value={1} max={8} />
          <Progress label="Copying" value={3} max={8} valueText="3 of 8" />
          <Progress label="Copying" size="lg" value={1} valueText="All 8" />
          <Progress label="Starting" value={null} />
        </div>
      ),
    },
    {
      name: "Meter: high is bad",
      Demo: () => (
        <div className="g-column">
          {[0.42, 0.91, 0.97].map((value) => (
            <Meter
              key={value}
              label="Disk"
              value={value}
              valueText={`${value * 500} of 500 GB`}
              thresholds={{ warning: 0.8, danger: 0.95 }}
            />
          ))}
        </div>
      ),
    },
    {
      name: "Meter: low is bad",
      Demo: () => (
        <div className="g-column">
          {[60, 20, 0].map((value) => (
            <Meter
              key={value}
              label="Requests left"
              value={value}
              max={100}
              valueText={`${value} of 100`}
              thresholds={{ warning: 25, danger: 10 }}
            />
          ))}
        </div>
      ),
    },
    {
      name: "Meter: a mark, a note, a color, a fixed tone and unknown",
      Demo: () => (
        <div className="g-column">
          <Meter
            label="Disk"
            size="lg"
            value={0.71}
            valueText="355 of 500 GB"
            marker={{ value: 0.9, label: "Alerts start at 450 GB" }}
            note="Full in about 40 days"
          />
          <Meter label="Music" value={0.5} color="var(--pg-series-3)" size="sm" />
          <Meter label="Signatures" value={3} max={3} valueText="3 of 3" tone="ok" />
          <Meter label="Memory" value={null} />
        </div>
      ),
    },
    {
      name: "Meter: words without a written label",
      Demo: () => <Meter label="Used" hideLabel value={0.4} valueText="40 of 100 GB" />,
    },
    {
      name: "Meter with parts",
      Demo: () => (
        <div className="g-column">
          <Meter
            label="By kind"
            size="lg"
            max={10}
            valueText="8 of 10 TB"
            value={[
              { id: "a", label: "Repositories, 4 TB", value: 4 },
              { id: "b", label: "Models, 3 TB", value: 3 },
              { id: "c", label: "Blocked, 1 TB", value: 1, tone: "neutral", striped: true },
            ]}
          />
        </div>
      ),
    },
  ],
} satisfies GalleryPage;
