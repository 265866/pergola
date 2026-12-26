import { RouteFocus, SkipLink } from "../../index";
import type { GalleryPage } from "../types";

export default {
  part: "SkipLink",
  states: [
    {
      name: "Press Tab to see the skip link",
      Demo: () => (
        <>
          <SkipLink />
          <RouteFocus path="/" />
        </>
      ),
    },
  ],
} satisfies GalleryPage;
