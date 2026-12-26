import { useEffect, useState } from "react";
import {
  Button,
  DataTable,
  Headline,
  NeedsYouList,
  Page,
  RightRail,
  Section,
  type TableSort,
  useAppShell,
} from "../../index";
import { ago, ITEMS } from "../data";
import { COLUMNS } from "../example/columns";
import { NEEDS } from "../example/needs";
import { ExampleShell, LONG_NAV } from "../example/shell";
import type { GalleryPage } from "../types";

function Overview() {
  const [sort, setSort] = useState<TableSort | null>(null);
  const groups = [
    { id: "repository", title: "Repositories" },
    { id: "model", title: "Models" },
  ].map((group) => {
    const rows = ITEMS.filter((item) => item.kind === group.id);
    return { ...group, rows, count: rows.length };
  });
  return (
    <Page
      title="Overview"
      updatedAt={ago(8, "s")}
      onRefresh={() => {}}
      headline={
        <Headline
          state="problem"
          title={[
            { id: "gone", text: "1 taken down", state: "problem" },
            { id: "failing", text: "1 failing", state: "warning" },
          ]}
          detail={`${ITEMS.length} items · next check in 42 min`}
          action={<Button variant="primary">Check now</Button>}
        />
      }
      rail={
        <RightRail label="Needs you">
          <NeedsYouList items={NEEDS} />
        </RightRail>
      }
    >
      <Section title="Watched items" count={ITEMS.length}>
        <DataTable
          label="Watched items"
          columns={COLUMNS}
          groups={groups}
          rowKey={(item) => item.name}
          rowState={(item) => ({ href: `/items/${item.name}` })}
          sort={sort}
          onSortChange={setSort}
        />
      </Section>
    </Page>
  );
}

function OpenMenu() {
  const { setMenuOpen } = useAppShell();
  useEffect(() => {
    if (window.matchMedia("(max-width: 767.98px)").matches) setMenuOpen(true);
  }, [setMenuOpen]);
  return null;
}

/** A whole app page. It is not a part, so it also shows how the parts fit together. */
export default {
  part: "Example",
  states: [
    {
      name: "Overview",
      solo: true,
      Demo: () => (
        <ExampleShell>
          <Overview />
        </ExampleShell>
      ),
    },
    {
      name: "More than five pages",
      solo: true,
      Demo: () => (
        <ExampleShell nav={LONG_NAV}>
          <Overview />
          <OpenMenu />
        </ExampleShell>
      ),
    },
  ],
} satisfies GalleryPage;
