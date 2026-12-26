import { Link } from "../../index";
import type { GalleryPage } from "../types";

export default {
  part: "Link",
  states: [
    {
      name: "Inside the app, on another site, in a new tab, a download",
      Demo: () => (
        <div className="g-row">
          <Link href="#inside">Inside</Link>
          <Link href="https://example.com/">Another site</Link>
          <Link href="https://example.com/" external>
            New tab
          </Link>
          <Link href="/export.csv" download>
            Download
          </Link>
        </div>
      ),
    },
  ],
} satisfies GalleryPage;
