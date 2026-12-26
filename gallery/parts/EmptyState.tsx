import { Button, EmptyState, IconBell, LinkButton, Section } from "../../index";
import type { GalleryPage } from "../types";

export default {
  part: "EmptyState",
  states: [
    {
      name: "Panel",
      Demo: () => (
        <EmptyState
          title="No alerts yet"
          icon={<IconBell size={20} />}
          action={<Button size="sm">Add an item</Button>}
        >
          Alerts show up here when an item stops answering.
        </EmptyState>
      ),
    },
    {
      name: "Panel, only a title",
      Demo: () => <EmptyState title="Nothing was copied today" />,
    },
    {
      name: "Line, no match",
      Demo: () => (
        <Section aria-label="Frame">
          <EmptyState
            look="line"
            kind="no-match"
            title="Nothing matches"
            action={<Button size="sm">Clear filters</Button>}
          />
        </Section>
      ),
    },
    {
      name: "Line, nothing yet and not loaded",
      Demo: () => (
        <Section aria-label="Frame">
          <EmptyState look="line" title="No alerts yet" />
          <EmptyState look="line" kind="not-loaded" title="Not loaded" />
        </Section>
      ),
    },
    {
      name: "Page",
      solo: true,
      Demo: () => (
        <main>
          <EmptyState
            look="page"
            title="Page not found"
            action={<LinkButton href="#overview">Go to the overview</LinkButton>}
          >
            It may have been removed, or the link is wrong.
          </EmptyState>
        </main>
      ),
    },
  ],
} satisfies GalleryPage;
