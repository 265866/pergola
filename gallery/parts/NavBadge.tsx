import { NavBadge } from "../../index";
import type { GalleryPage } from "../types";

export default {
  part: "NavBadge",
  states: [
    {
      name: "Counts",
      Demo: () => (
        <div className="g-row">
          <NavBadge value={{ kind: "count", count: 2, label: "2 alerts", tone: "danger" }} />
          <NavBadge value={{ kind: "count", count: 4, label: "4 unsaved", tone: "warning" }} />
          <NavBadge value={{ kind: "count", count: 12, label: "12 new", tone: "info" }} />
          <NavBadge value={{ kind: "count", count: "100+", label: "more than 100 games" }} />
        </div>
      ),
    },
    {
      name: "A count of zero shows nothing",
      Demo: () => <NavBadge value={{ kind: "count", count: 0, label: "none" }} />,
    },
    {
      name: "Alert",
      Demo: () => (
        <div className="g-row">
          <NavBadge value={{ kind: "alert", label: "the backup is overdue" }} />
        </div>
      ),
    },
    {
      name: "Health",
      Demo: () => (
        <div className="g-row">
          <NavBadge value={{ kind: "dot", tone: "ok", label: "all up", text: "7/7" }} />
          <NavBadge value={{ kind: "dot", tone: "danger", label: "1 down", text: "6/7" }} />
          <NavBadge value={{ kind: "dot", tone: "warning", label: "slow" }} />
          <NavBadge value={{ kind: "dot", tone: "neutral", label: "unknown" }} />
        </div>
      ),
    },
  ],
} satisfies GalleryPage;
