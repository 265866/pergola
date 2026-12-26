import { RightRail, Section } from "../../index";
import { ExampleShell, PlainPage } from "../example/shell";
import type { GalleryPage } from "../types";

const rail = (
  <RightRail label="Details">
    <Section title="Needs you" frame="padded">
      <p className="g-text">In a narrow window this comes right after the headline.</p>
    </Section>
    <Section title="Disk" frame="padded">
      <p className="g-text">It keeps its state when the window changes.</p>
    </Section>
  </RightRail>
);

export default {
  part: "RightRail",
  states: [
    {
      name: "Beside the page",
      solo: true,
      Demo: () => (
        <ExampleShell>
          <PlainPage rail={rail} />
        </ExampleShell>
      ),
    },
  ],
} satisfies GalleryPage;
