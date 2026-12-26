import { Link, MetaRow } from "../../index";
import type { GalleryPage } from "../types";

export default {
  part: "MetaRow",
  states: [
    {
      name: "Facts that wrap",
      Demo: () => (
        <div className="g-column">
          <MetaRow>
            <span>Repository</span>
            <span>20.8 MB</span>
            <Link href="#owner">example</Link>
            <span>copied 2 min ago</span>
            <span>checked every hour</span>
            <span>branch main</span>
          </MetaRow>
        </div>
      ),
    },
  ],
} satisfies GalleryPage;
