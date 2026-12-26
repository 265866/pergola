import { Page, Section } from "pergola";
import { createRoot } from "react-dom/client";
import { Shell } from "./shared/shell";

const root = document.getElementById("root");
if (root)
  createRoot(root).render(
    <Shell>
      <Page title="Overview" onRefresh={() => {}}>
        <Section title="Activity" frame="padded">
          <p>Nothing happened today.</p>
        </Section>
      </Page>
    </Shell>,
  );
