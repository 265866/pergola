import { useEffect, useState } from "react";
import {
  Button,
  IconActivity,
  IconBox,
  IconList,
  Page,
  RightRail,
  Section,
  type TabItem,
  Tabs,
  type TabsProps,
} from "../../index";
import { ExampleShell } from "../example/shell";
import type { GalleryPage } from "../types";

const PAGES: readonly TabItem[] = [
  { id: "code", label: "Code", href: "#code" },
  { id: "copies", label: "Copies", href: "#copies", count: 42 },
  {
    id: "alerts",
    label: "Alerts",
    href: "#alerts",
    badge: { kind: "alert", label: "1 needs attention" },
  },
  {
    id: "compare",
    label: "Compare",
    href: "#compare",
    disabledReason: "There is only one copy so far.",
  },
];

const MANY: readonly TabItem[] = [
  "Overview",
  "Activity",
  "Copies",
  "Commits",
  "Releases",
  "Compare",
  "Storage",
  "Workers",
  "Notifications",
  "History",
].map((label) => ({ id: label, label, href: `/${label.toLowerCase()}` }));

/** A tab that comes later, as with a feature that turns out to be on. */
function Growing() {
  const [tabs, setTabs] = useState(MANY);
  const add = () => setTabs([...MANY, { id: "Archive", label: "Archive", href: "/archive" }]);
  return (
    <div className="g-column">
      <Tabs label="Growing" current="Storage" tabs={tabs} />
      <Button onClick={add}>Add a tab</Button>
    </div>
  );
}

function Panels() {
  const [current, setCurrent] = useState("body");
  return (
    <Tabs
      label="Request"
      current={current}
      onChange={setCurrent}
      tabs={[
        { id: "body", label: "Body", icon: <IconBox size={14} /> },
        { id: "headers", label: "Headers", count: 14, icon: <IconList size={14} /> },
        { id: "timing", label: "Timing", disabledReason: "The request is still running." },
        { id: "notes", label: "Notes", dirty: true, icon: <IconActivity size={14} /> },
      ]}
    >
      <p className="g-text">The {current} panel.</p>
    </Tabs>
  );
}

/** Scrolls down once, so the picture shows the tabs where they stick. */
function Stuck(props: Partial<TabsProps>) {
  useEffect(() => {
    // The font changes heights, and scrolling before it arrives lands a pixel off.
    void document.fonts.ready.then(() => window.scrollTo(0, 400));
  }, []);
  return (
    <ExampleShell banner={<div className="pg-section-error">The server cannot be reached.</div>}>
      <Page
        title="example/tools"
        crumbs={[{ label: "Overview", href: "/" }]}
        back={{ href: "/" }}
        meta="Repository"
        tabs={
          <Tabs
            label="Item pages"
            current="copies"
            sticky
            stuckLead="example/tools"
            tabs={PAGES}
            {...props}
          />
        }
        rail={
          <RightRail label="Details" scroll="self">
            <Section title="Details" frame="padded">
              <p className="g-text">It goes as high as the tabs.</p>
            </Section>
          </RightRail>
        }
      >
        {[1, 2, 3, 4].map((day) => (
          <div key={day} style={{ minHeight: 420 }}>
            <p
              className="g-text"
              data-sticks=""
              style={{
                position: "sticky",
                top: "var(--pg-sticky-top)",
                padding: "8px 0",
                background: "var(--pg-page)",
              }}
            >
              Day {day}, which sticks under the tabs
            </p>
            <Section aria-label={`Copies of day ${day}`} frame="padded">
              <p className="g-text">Copies of day {day}.</p>
            </Section>
          </div>
        ))}
      </Page>
    </ExampleShell>
  );
}

export default {
  part: "Tabs",
  states: [
    { name: "Pages", Demo: () => <Tabs label="Item pages" current="code" tabs={PAGES} /> },
    { name: "Panels", Demo: Panels },
    {
      name: "More than fit",
      Demo: () => (
        <div className="g-column">
          <Tabs label="Many pages" current="Releases" tabs={MANY} />
        </div>
      ),
    },
    { name: "One more tab", Demo: Growing },
    {
      name: "All of them shown",
      Demo: () => (
        <div className="g-column">
          <Tabs label="All pages" current="Releases" tabs={MANY} overflow="wrap" />
        </div>
      ),
    },
    { name: "Stuck under a banner and the strip", solo: true, Demo: () => <Stuck /> },
    {
      name: "Stuck, on more than one line",
      solo: true,
      Demo: () => <Stuck tabs={MANY} current="Commits" overflow="wrap" stuckLead={undefined} />,
    },
  ],
} satisfies GalleryPage;
