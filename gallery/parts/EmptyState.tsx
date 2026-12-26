import { Button, EmptyState, IconBell } from "../../index";
import type { GalleryPage } from "../types";

export default {
  part: "EmptyState",
  states: [
    {
      name: "Panel",
      Demo: () => (
        <EmptyState title="No alerts yet" icon={<IconBell size={20} />}>
          Alerts show up here when an item stops answering.
        </EmptyState>
      ),
    },
    {
      name: "Line, no match",
      Demo: () => (
        <EmptyState
          look="line"
          kind="no-match"
          title="Nothing matches"
          action={<Button size="sm">Clear filters</Button>}
        />
      ),
    },
    { name: "Page", solo: true, Demo: () => <EmptyState look="page" title="Page not found" /> },
  ],
} satisfies GalleryPage;
