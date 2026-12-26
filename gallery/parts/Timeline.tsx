import { Badge, IconBox, Timeline, type TimelineItem } from "../../index";
import { ago } from "../data";
import type { GalleryPage } from "../types";

const items: readonly TimelineItem[] = [
  {
    id: "6",
    at: ago(8, "min"),
    title: "Copied 14 files",
    tone: "ok",
    end: "2.1 MB",
    href: "#copy-6",
    selected: true,
  },
  {
    id: "5",
    at: ago(2, "h"),
    title: "No answer",
    tone: "warning",
    detail: "Timed out after 20 s",
    end: <Badge>example/tools</Badge>,
    href: "#copy-5",
  },
  {
    id: "4",
    at: ago(5, "h"),
    title: "Three files changed",
    more: <p className="g-text">Two were added and one was removed.</p>,
  },
  { id: "3", at: ago(20, "h"), title: "Copied everything", icon: <IconBox size={14} /> },
  {
    id: "2",
    at: ago(26, "h"),
    title: "Taken down",
    tone: "danger",
    detail: "The owner removed it",
  },
  { id: "1", at: ago(30, "h"), title: "Added to the watchlist", muted: true },
];

export default {
  part: "Timeline",
  states: [
    { name: "Ages", Demo: () => <Timeline label="Activity" items={items} /> },
    { name: "Days", Demo: () => <Timeline label="Activity by day" items={items} days /> },
    {
      name: "Both times",
      Demo: () => <Timeline label="Latest" items={items.slice(1, 3)} time="both" />,
    },
    {
      name: "Long and unbroken text",
      Demo: () => (
        <Timeline
          label="Long"
          items={[
            {
              id: "long",
              at: ago(8, "min"),
              title:
                "example/a-repository-with-a-very-long-name-that-has-no-place-to-break_and_goes_on",
              detail:
                "it_01hq8z6y4f7mxk2v9c3b5n8p0r1s4t6w8z0a2d4f6h8jit_01hq8z6y4f7mxk2v9c3b5n8p0r1s4",
              end: "123,456,789 bytes",
            },
          ]}
        />
      ),
    },
  ],
} satisfies GalleryPage;
