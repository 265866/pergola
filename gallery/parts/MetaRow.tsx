import { Badge, LinkButton, MetaRow } from "../../index";
import type { GalleryPage } from "../types";

export default {
  part: "MetaRow",
  states: [
    {
      name: "Facts that wrap",
      Demo: () => (
        <div className="g-column">
          <MetaRow>
            <span>Repository</span>
            <span>20.8 MB</span>
            <LinkButton variant="link" href="#owner">
              example
            </LinkButton>
            {null}
            <span>copied 2 min ago</span>
            <span>checked every hour</span>
            <Badge>main</Badge>
          </MetaRow>
        </div>
      ),
    },
    { name: "One fact", Demo: () => <MetaRow>Repository</MetaRow> },
    {
      name: "Long and unbroken text",
      Demo: () => (
        <div className="g-column" style={{ maxWidth: 200 }}>
          <MetaRow>
            <span>Repository</span>
            <span>a_name_with_no_place_to_break_that_is_longer_than_the_room_it_has</span>
            <span>20.8 MB</span>
          </MetaRow>
        </div>
      ),
    },
  ],
} satisfies GalleryPage;
