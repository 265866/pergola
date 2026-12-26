import { RelativeTime } from "../../index";
import { ago, NOW } from "../data";
import type { GalleryPage } from "../types";

const LONG = "Waiting-for-storage-node-0123456789abcdefghijklmnopqrstuvwxyz";

export default {
  part: "RelativeTime",
  states: [
    {
      name: "Past, future, now",
      Demo: () => (
        <div className="g-column">
          <RelativeTime at={ago(8, "s")} />
          <RelativeTime at={ago(3, "h")} prefix="Checked" titlePrefix="Last checked" />
          <RelativeTime at={ago(-40, "min")} prefix="Next check" />
          <RelativeTime at={NOW()} />
        </div>
      ),
    },
    {
      name: "Bare",
      Demo: () => (
        <div className="g-column">
          <RelativeTime at={ago(5, "min")} style="bare" />
          <RelativeTime at={NOW()} style="bare" />
        </div>
      ),
    },
    {
      name: "A date after a while, or never",
      Demo: () => (
        <div className="g-column">
          <RelativeTime at={ago(40, "d")} />
          <RelativeTime at={ago(400, "d")} />
          <RelativeTime at={ago(40, "d")} dateAfter={false} />
        </div>
      ),
    },
    {
      name: "With the exact time",
      Demo: () => (
        <div className="g-column">
          <RelativeTime at={ago(3, "h")} exact="time" />
          <RelativeTime at={ago(-2, "d")} exact="short" prefix="Ends" />
          <RelativeTime at={ago(40, "d")} exact="short" />
        </div>
      ),
    },
    {
      name: "Nothing yet, and unreadable",
      Demo: () => (
        <div className="g-column">
          <RelativeTime at={null} />
          <RelativeTime at={undefined} fallback="Not checked yet" />
          <RelativeTime at="soon" />
        </div>
      ),
    },
    {
      name: "A long word",
      Demo: () => (
        <div className="g-column">
          <RelativeTime at={ago(3, "h")} prefix={LONG} exact="full" />
          <RelativeTime at={null} fallback={LONG} />
        </div>
      ),
    },
  ],
} satisfies GalleryPage;
