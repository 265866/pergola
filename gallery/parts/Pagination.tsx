import { LoadMore, Pagination } from "../../index";
import type { GalleryPage } from "../types";

export default {
  part: "Pagination",
  states: [
    {
      name: "Newer and older",
      Demo: () => (
        <Pagination label="Alert pages" newer={null} older={{ href: "#older" }} range="1 to 50" />
      ),
    },
    { name: "Load more", Demo: () => <LoadMore onMore={() => {}} note="50 of 1,204" /> },
    { name: "Failed", Demo: () => <LoadMore onMore={() => {}} error="no answer" /> },
    { name: "The end", Demo: () => <LoadMore onMore={null} end="Start of history" /> },
  ],
} satisfies GalleryPage;
