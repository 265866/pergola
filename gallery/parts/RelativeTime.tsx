import { RelativeTime } from "../../index";
import { ago } from "../data";
import type { GalleryPage } from "../types";

export default {
  part: "RelativeTime",
  states: [
    {
      name: "Past, future, never, long ago, with the exact time",
      Demo: () => (
        <div className="g-column">
          <RelativeTime at={ago(8, "s")} />
          <RelativeTime at={ago(-40, "min")} prefix="Next check" />
          <RelativeTime at={null} />
          <RelativeTime at={ago(40, "d")} />
          <RelativeTime at={ago(3, "h")} exact="short" titlePrefix="Last seen" />
        </div>
      ),
    },
  ],
} satisfies GalleryPage;
