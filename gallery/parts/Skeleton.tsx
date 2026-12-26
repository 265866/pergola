import { Skeleton } from "../../index";
import type { GalleryPage } from "../types";

export default {
  part: "Skeleton",
  states: [
    { name: "Block", Demo: () => <Skeleton width={180} height={28} /> },
    {
      name: "Lines",
      Demo: () => (
        <div className="g-column">
          <Skeleton lines={4} />
        </div>
      ),
    },
    { name: "Round", Demo: () => <Skeleton width={32} height={32} round /> },
  ],
} satisfies GalleryPage;
