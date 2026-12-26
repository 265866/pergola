import { ErrorState } from "../../index";
import type { GalleryPage } from "../types";

export default {
  part: "ErrorState",
  states: [
    {
      name: "Panel, with Retry",
      Demo: () => <ErrorState title="Could not load the alerts" error="502" onRetry={() => {}} />,
    },
    {
      name: "Line, retrying by itself",
      Demo: () => <ErrorState look="line" title="You are offline" note="Trying again every 3 s" />,
    },
  ],
} satisfies GalleryPage;
