import { Timeline } from "../../index";
import { ago } from "../data";
import type { GalleryPage } from "../types";

const items = [
  { id: "3", at: ago(8, "min"), title: "Copied 14 files", tone: "ok" },
  { id: "2", at: ago(2, "h"), title: "No answer", tone: "warning", detail: "Timed out after 20 s" },
  { id: "1", at: ago(26, "h"), title: "Added to the watchlist", muted: true },
] as const;

export default {
  part: "Timeline",
  states: [
    { name: "Ages", Demo: () => <Timeline label="Activity" items={items} /> },
    { name: "Days", Demo: () => <Timeline label="Activity" items={items} days /> },
  ],
} satisfies GalleryPage;
