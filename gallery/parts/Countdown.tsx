import { Countdown } from "../../index";
import { ago } from "../data";
import type { GalleryPage } from "../types";

const LONG = "Waiting-for-storage-node-0123456789abcdefghijklmnopqrstuvwxyz";

const LIMITS = { warnAt: 120_000, dangerAt: 60_000 };

export default {
  part: "Countdown",
  states: [
    {
      name: "Running",
      Demo: () => <Countdown label="Hold ends" to={ago(-9, "min")} {...LIMITS} />,
    },
    { name: "Warning", Demo: () => <Countdown label="Hold ends" to={ago(-90, "s")} {...LIMITS} /> },
    { name: "Danger", Demo: () => <Countdown label="Hold ends" to={ago(-50, "s")} {...LIMITS} /> },
    { name: "Over", Demo: () => <Countdown label="Hold ends" to={ago(1, "min")} {...LIMITS} /> },
    {
      name: "Over, when the end is good news",
      Demo: () => <Countdown label="Opens" to={ago(1, "min")} expired="Open now" />,
    },
    {
      name: "From an hour on: words, or a clock",
      Demo: () => (
        <div className="g-column">
          <Countdown label="Resets" to={ago(-178, "min")} />
          <Countdown label="Resets" to={ago(-178, "min")} style="clock" />
          <Countdown label="Resets" to={ago(-66, "h")} />
        </div>
      ),
    },
    {
      name: "A verdict from the app",
      Demo: () => (
        <div className="g-column">
          {(
            [
              ["ok", "Ready to finish"],
              ["warning", "Waiting for one more block"],
              ["danger", "Cancelled"],
              ["info", "Being checked"],
              ["neutral", "Not started"],
            ] as const
          ).map(([tone, words]) => (
            <Countdown
              key={tone}
              label="Recovery"
              to={ago(1, "min")}
              status={{ tone, text: words }}
            />
          ))}
        </div>
      ),
    },
    {
      name: "A long word",
      Demo: () => (
        <div className="g-column">
          <Countdown label="Backup" to={ago(1, "min")} expired={LONG} />
        </div>
      ),
    },
  ],
} satisfies GalleryPage;
