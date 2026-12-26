import { IconBox, LinkButton, Section } from "../../index";
import type { GalleryPage } from "../types";

const text = <p className="g-text">Every item was checked in the last ten minutes.</p>;
const action = (
  <LinkButton href="#all" variant="link">
    See all
  </LinkButton>
);

export default {
  part: "Section",
  states: [
    {
      name: "Padded, with a count, a caption and an action",
      Demo: () => (
        <Section
          title="Watched items"
          count={6}
          caption="checked every hour"
          action={action}
          icon={<IconBox size={14} />}
          frame="padded"
        >
          {text}
        </Section>
      ),
    },
    {
      name: "No frame",
      Demo: () => (
        <Section title="Notes" headingLevel={3} frame="none">
          {text}
        </Section>
      ),
    },
    { name: "First load", Demo: () => <Section title="Watched items" loading /> },
    {
      name: "First load failed",
      Demo: () => (
        <Section title="Watched items" error="the server did not answer" onRetry={() => {}} />
      ),
    },
    {
      name: "Refresh failed, over the old data",
      Demo: () => (
        <Section
          title="Watched items"
          count={6}
          frame="padded"
          error="the server did not answer"
          onRetry={() => {}}
        >
          {text}
        </Section>
      ),
    },
    {
      name: "Stale without an error",
      Demo: () => (
        <Section title="Watched items" frame="padded" stale>
          {text}
        </Section>
      ),
    },
    {
      name: "A refresh failed, without a title",
      Demo: () => (
        <Section aria-label="Notes" frame="padded" error="the server did not answer">
          <p className="g-text">What was there before.</p>
        </Section>
      ),
    },
    { name: "Not loaded", Demo: () => <Section title="Watched items" unavailable /> },
  ],
} satisfies GalleryPage;
