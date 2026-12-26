import { CopyButton } from "../../index";
import type { GalleryPage } from "../types";

export default {
  part: "CopyButton",
  states: [
    {
      name: "Icon, and with its label",
      Demo: () => (
        <div className="g-row">
          <CopyButton value="it_01hq8z6y4f7m" label="Copy id" />
          <CopyButton value="it_01hq8z6y4f7m" label="Copy id" showLabel />
        </div>
      ),
    },
  ],
} satisfies GalleryPage;
