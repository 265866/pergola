import { Button, IconArrowRight, IconPlus, IconTrash } from "../../index";
import type { GalleryPage } from "../types";

export default {
  part: "Button",
  states: [
    {
      name: "Variants",
      Demo: () => (
        <div className="g-row">
          <Button variant="primary">Check now</Button>
          <Button>Open</Button>
          <Button variant="ghost">Skip</Button>
          <Button variant="danger">Delete key</Button>
          <Button variant="danger-quiet">Delete</Button>
        </div>
      ),
    },
    {
      name: "Small",
      Demo: () => (
        <div className="g-row">
          <Button size="sm" variant="primary">
            Check now
          </Button>
          <Button size="sm">Open</Button>
          <Button size="sm" variant="ghost">
            Skip
          </Button>
        </div>
      ),
    },
    {
      name: "Icons",
      Demo: () => (
        <div className="g-row">
          <Button variant="primary" icon={<IconPlus size={14} />}>
            Add item
          </Button>
          <Button variant="danger-quiet" icon={<IconTrash size={14} />}>
            Remove
          </Button>
          <Button iconEnd={<IconArrowRight size={14} />}>Next</Button>
        </div>
      ),
    },
    {
      name: "Busy",
      Demo: () => (
        <div className="g-row">
          <Button variant="primary" busy busyLabel="Saving">
            Save
          </Button>
          <Button busy>Check now</Button>
        </div>
      ),
    },
    {
      name: "Disabled, and disabled with a reason",
      Demo: () => (
        <div className="g-row">
          <Button variant="primary" disabled>
            Save
          </Button>
          <Button variant="danger-quiet" disabledReason="16 of these are sold. Archive it instead.">
            Delete product
          </Button>
        </div>
      ),
    },
    {
      name: "Toggle",
      Demo: () => (
        <div className="g-row">
          <Button pressed>Only failing</Button>
          <Button pressed={false}>Only mine</Button>
        </div>
      ),
    },
    {
      name: "As text in a sentence",
      Demo: () => (
        <p className="g-text">
          The last check failed. <Button variant="link">Check again</Button> or wait for the next
          one.
        </p>
      ),
    },
    {
      name: "Full width, with a label that wraps",
      Demo: () => (
        <div className="g-column">
          <Button block variant="primary">
            Approve and run it, which adds your approval to the two already given
          </Button>
        </div>
      ),
    },
  ],
} satisfies GalleryPage;
