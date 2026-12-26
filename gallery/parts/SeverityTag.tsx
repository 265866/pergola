import { SEVERITY_TONE, type Severity, SeverityTag } from "../../index";
import type { GalleryPage } from "../types";

export default {
  part: "SeverityTag",
  states: [
    {
      name: "Every severity",
      Demo: () => (
        <div className="g-row">
          {(Object.keys(SEVERITY_TONE) as Severity[]).map((severity) => (
            <SeverityTag key={severity} severity={severity} />
          ))}
        </div>
      ),
    },
    {
      name: "A word of the app's own",
      Demo: () => <SeverityTag severity="overdue" label="2 days late" />,
    },
  ],
} satisfies GalleryPage;
