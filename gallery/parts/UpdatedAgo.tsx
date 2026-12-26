import { UpdatedAgo } from "../../index";
import { ago } from "../data";
import type { GalleryPage } from "../types";

export default {
  part: "UpdatedAgo",
  states: [
    { name: "Fresh", Demo: () => <UpdatedAgo at={ago(8, "s")} interval="every 15 s" /> },
    { name: "Compact", Demo: () => <UpdatedAgo at={ago(8, "s")} compact /> },
    { name: "Failed", Demo: () => <UpdatedAgo at={ago(6, "min")} failed error="no answer" /> },
    { name: "Nothing loaded", Demo: () => <UpdatedAgo at={null} /> },
  ],
} satisfies GalleryPage;
