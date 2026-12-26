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
import { ago, ITEMS, type WatchedItem } from "../data";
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

/** Every row is one line, which is what lets a long table leave out the rows out of view. */
const MANY: readonly WatchedItem[] = Array.from({ length: 160 }, (_, index) => {
  const [item] = ITEMS.slice(index % ITEMS.length);
  if (!item) throw new Error("There are no items");
  return {
    ...item,
    name: `${item.name}-${String(index + 1).padStart(3, "0")}`,
    bytes: item.bytes + index * 1000,
  };
});

function Many({ tables = 1 }: { tables?: number }) {
  return (
    <main className="g-frame">
      {Array.from({ length: tables }, (_, index) => (
        <ManyRows key={String(index)} title={index === 0 ? "Watched items" : "Other items"} />
      ))}
    </main>
  );
}

function ManyRows({ title }: { title: string }) {
  const [sort, setSort] = useState<TableSort | null>(null);
  return (
    <Section title={title} count={MANY.length}>
      <DataTable
        label={title}
        columns={COLUMNS}
        rowKey={({ name }) => name}
        rows={MANY}
        rowState={({ name }) => ({ href: `#${name}` })}
        sort={sort}
        onSortChange={setSort}
      />
    </Section>
  );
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
    { name: "A table of 160 rows", solo: true, Demo: Many },
    { name: "Two tables of 160 rows", solo: true, Demo: () => <Many tables={2} /> },
  ],
} satisfies GalleryPage;
