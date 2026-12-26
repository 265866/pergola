import { Badge, IconLock } from "../../index";
import type { GalleryPage } from "../types";

export default {
  part: "Badge",
  states: [
    {
      name: "Facts",
      Demo: () => (
        <div className="g-row">
          <Badge>latest</Badge>
          <Badge outline mono>
            tag:web
          </Badge>
          <Badge icon={<IconLock size={11} />}>private</Badge>
          <Badge color="var(--pg-series-1)">Games</Badge>
        </div>
      ),
    },
    {
      name: "Link and toggle",
      Demo: () => (
        <div className="g-row">
          <Badge href="#v2">v2.0</Badge>
          <Badge pressed onPressedChange={() => {}}>
            drafts
          </Badge>
        </div>
      ),
    },
  ],
} satisfies GalleryPage;
