import { Countdown } from "../../index";
import { ago } from "../data";
import type { GalleryPage } from "../types";

export default {
  part: "Countdown",
  states: [
    { name: "Clock", Demo: () => <Countdown label="Hold ends" to={ago(-9, "min")} /> },
    {
      name: "Almost over",
      Demo: () => (
        <Countdown label="Hold ends" to={ago(-50, "s")} warnAt={120_000} dangerAt={60_000} />
      ),
    },
    { name: "Words", Demo: () => <Countdown label="Resets" to={ago(-3, "h")} style="words" /> },
    { name: "Over", Demo: () => <Countdown label="Hold ends" to={ago(1, "min")} /> },
  ],
} satisfies GalleryPage;
