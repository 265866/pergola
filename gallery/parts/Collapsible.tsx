import { Button, Collapsible, LineClamp } from "../../index";
import type { GalleryPage } from "../types";

export default {
  part: "Collapsible",
  states: [
    {
      name: "Row, open",
      Demo: () => (
        <Collapsible
          defaultOpen
          summary="3 older copies"
          actions={<Button size="sm">Remove</Button>}
        >
          <p className="g-text">From October and November.</p>
        </Collapsible>
      ),
    },
    {
      name: "Text, closed",
      Demo: () => (
        <Collapsible look="text" summary="Advanced">
          <p className="g-text">Hidden until it is opened.</p>
        </Collapsible>
      ),
    },
    {
      name: "Cut to two lines",
      Demo: () => (
        <div className="g-column">
          <LineClamp lines={2}>
            This release fixes the way empty folders are copied, retries a dropped connection twice
            before it gives up, and writes the size of each copy to the log so that a sudden change
            is easy to find.
          </LineClamp>
        </div>
      ),
    },
  ],
} satisfies GalleryPage;
