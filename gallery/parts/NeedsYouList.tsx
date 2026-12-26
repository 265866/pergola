import { NeedsYouList } from "../../index";
import { NEEDS } from "../example/needs";
import type { GalleryPage } from "../types";

export default {
  part: "NeedsYouList",
  states: [
    { name: "Two items", Demo: () => <NeedsYouList items={NEEDS} /> },
    { name: "Nothing", Demo: () => <NeedsYouList items={[]} /> },
    { name: "First load", Demo: () => <NeedsYouList items={[]} loading /> },
    {
      name: "Failed",
      Demo: () => <NeedsYouList items={[]} error="the server did not answer" onRetry={() => {}} />,
    },
  ],
} satisfies GalleryPage;
