import { Badge, Button, Collapsible, LineClamp, Section } from "../../index";
import type { GalleryPage } from "../types";

const LONG =
  "This release fixes the way empty folders are copied, retries a dropped connection twice before it gives up, and writes the size of each copy to the log so that a sudden change is easy to find.";

export default {
  part: "Collapsible",
  states: [
    {
      name: "Rows, open and closed",
      Demo: () => (
        <Section aria-label="Frame">
          <Collapsible
            defaultOpen
            summary={
              <>
                Older copies <Badge>3</Badge>
              </>
            }
            actions={<Button size="sm">Remove</Button>}
          >
            <p className="g-text">From October and November.</p>
          </Collapsible>
          <Collapsible summary="Logs" keepMounted>
            <p className="g-text">Kept in the page while it is closed.</p>
          </Collapsible>
        </Section>
      ),
    },
    {
      name: "Text, closed and open",
      Demo: () => (
        <div className="g-column">
          <Collapsible look="text" summary="Advanced">
            <p className="g-text">Hidden until it is opened.</p>
          </Collapsible>
          <Collapsible look="text" summary="Details" defaultOpen>
            <p className="g-text">The check timed out after 20 seconds.</p>
          </Collapsible>
        </div>
      ),
    },
    {
      name: "Cut to two lines, and short enough to show",
      Demo: () => (
        <div className="g-column">
          <LineClamp lines={2}>{LONG}</LineClamp>
          <LineClamp lines={2}>This release fixes one thing.</LineClamp>
        </div>
      ),
    },
  ],
} satisfies GalleryPage;
