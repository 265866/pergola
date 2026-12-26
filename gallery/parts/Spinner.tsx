import { Spinner } from "../../index";
import type { GalleryPage } from "../types";

export default {
  part: "Spinner",
  states: [
    {
      name: "Sizes",
      Demo: () => (
        <div className="g-row">
          <Spinner size={12} />
          <Spinner />
          <Spinner size={20} />
        </div>
      ),
    },
    { name: "With a label", Demo: () => <Spinner label="Reading the file" /> },
  ],
} satisfies GalleryPage;
