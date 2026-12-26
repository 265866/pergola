import { Button, Dialog } from "../../index";
import type { GalleryPage } from "../types";

const footer = (
  <>
    <Button>Cancel</Button>
    <Button variant="primary">Create key</Button>
  </>
);

const LINES = Array.from(
  { length: 24 },
  (_, line) => `Line ${line + 1} of a body that scrolls while the title and buttons stay.`,
);

export default {
  part: "Dialog",
  states: [
    {
      name: "Open",
      solo: true,
      Demo: () => (
        <Dialog
          open
          onClose={() => {}}
          title="New key"
          description="The key is shown once, after you create it."
          footer={footer}
        >
          <p className="g-text">The form goes here.</p>
        </Dialog>
      ),
    },
    {
      name: "Busy, with long content",
      solo: true,
      Demo: () => (
        <Dialog open busy onClose={() => {}} title="Release notes" size="lg" footer={footer}>
          {LINES.map((line) => (
            <p className="g-text" key={line}>
              {line}
            </p>
          ))}
        </Dialog>
      ),
    },
  ],
} satisfies GalleryPage;
