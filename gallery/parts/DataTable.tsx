import { type ReactNode, useEffect, useState } from "react";
import {
  Button,
  DataTable,
  IconBox,
  IconDatabase,
  Page,
  Section,
  type TableColumn,
  type TableSort,
  Tabs,
} from "../../index";
import { ITEMS, type WatchedItem } from "../data";
import { Accounts } from "../example/accounts";
import { COLUMNS } from "../example/columns";
import { Services } from "../example/services";
import { ExampleShell } from "../example/shell";
import { WatchList } from "../example/watch-list";
import type { GalleryPage } from "../types";

function Sorted() {
  const [sort, setSort] = useState<TableSort | null>({ column: "status", direction: "asc" });
  return (
    <Section title="Watched items" count={ITEMS.length}>
      <DataTable
        label="Watched items"
        columns={COLUMNS}
        rows={ITEMS}
        rowKey={(item) => item.name}
        rowState={(item) => ({ href: `#${item.name}` })}
        sort={sort}
        onSortChange={setSort}
      />
    </Section>
  );
}

const shared = {
  label: "Watched items",
  columns: COLUMNS,
  rowKey: (item: { name: string }) => item.name,
};

const LONG = "0x7f3c9d21e8b04a6f9c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f";

const PLAIN: readonly TableColumn<WatchedItem>[] = [
  {
    id: "name",
    header: "Item",
    cell: ({ name }) => name,
    sort: "asc",
    sortValue: ({ name }) => name,
  },
  { id: "kind", header: "Kind", cell: ({ kind }) => kind, kind: "muted" },
  { id: "hash", header: "Last commit", cell: () => LONG, kind: "code", width: "3fr" },
  {
    id: "bytes",
    header: "Size in bytes",
    cell: ({ bytes }) => bytes,
    kind: "number",
    width: "96px",
    sort: "desc",
    sortValue: ({ bytes }) => bytes,
  },
];

const NOTED: readonly TableColumn<WatchedItem>[] = COLUMNS.map((column, index) =>
  index > 0
    ? column
    : {
        ...column,
        before: ({ kind }) =>
          kind === "model" ? <IconBox size={14} /> : <IconDatabase size={14} />,
        under: ({ status }) =>
          status === "gone" ? "Taken down on request of its owner. The copies stay." : null,
      },
);
const older = (item: WatchedItem): WatchedItem => ({
  ...item,
  name: item.name.replace("example", "older"),
});

function Folding() {
  const [open, setOpen] = useState(true);
  const models = ITEMS.filter(({ kind }) => kind === "model");
  return (
    <Section title="Watched items">
      <DataTable
        {...shared}
        density="compact"
        groups={[
          {
            id: "model",
            title: "Models",
            count: models.length,
            end: "checked every hour",
            rows: models,
            open,
            onOpenChange: setOpen,
            footer: <Button variant="link">Show 12 more</Button>,
          },
          {
            id: "repository",
            title: "Repositories",
            count: 3,
            rows: [],
            open: false,
            onOpenChange: () => {},
          },
          { id: "dataset", title: "Datasets", count: 0, rows: [], empty: "No datasets yet." },
        ]}
      />
    </Section>
  );
}

/** Scrolls down once, so the picture shows the header where it stays. */
function Stacked() {
  useEffect(() => {
    // The font changes heights, and scrolling before it arrives lands a pixel off.
    void document.fonts.ready.then(() => window.scrollTo(0, 600));
  }, []);
  return (
    <ExampleShell banner={<div className="pg-section-error">The server cannot be reached.</div>}>
      <Page
        title="Services"
        crumbs={[{ label: "Overview", href: "/" }]}
        back={{ href: "/" }}
        tabs={
          <Tabs
            label="Service pages"
            current="now"
            sticky
            tabs={[
              { id: "now", label: "Now", href: "#now" },
              { id: "past", label: "Past", href: "#past" },
            ]}
          />
        }
      >
        <Services />
      </Page>
    </ExampleShell>
  );
}

/** A page of its own needs a main landmark and a heading. */
const Alone = ({ title, children }: { title: string; children: ReactNode }) => (
  <main className="g-frame">
    <h1 className="pg-sr-only">{title} example</h1>
    {children}
  </main>
);

export default {
  part: "DataTable",
  states: [
    { name: "Sorted, whole rows are links", Demo: Sorted },
    { name: "Compact, in groups that fold", Demo: Folding },
    {
      name: "Row states: below, selected, removed, fresh, muted",
      Demo: () => (
        <Section title="Watched items">
          <DataTable
            {...shared}
            rows={ITEMS}
            rowState={(item) => {
              if (item.name === "example/tools") return { selected: true };
              if (item.name === "sample/tile-engine") {
                return { removed: { text: "Removed sample/tile-engine", onUndo: () => {} } };
              }
              if (item.status === "failing") return { fresh: true };
              if (item.status === "gone") return { below: "The last five checks got no answer." };
              return { muted: true };
            }}
          />
        </Section>
      ),
    },
    {
      name: "Cards by default: a labelled line for each column",
      Demo: () => (
        <Section title="Watched items">
          <DataTable
            label="Watched items"
            columns={PLAIN}
            rows={ITEMS.slice(0, 2)}
            rowKey={({ name }) => name}
          />
        </Section>
      ),
    },
    {
      name: "Cards beside each other, where they fit",
      Demo: () => (
        <Section title="Watched items">
          <DataTable
            {...shared}
            rows={undefined}
            groups={[
              { id: "a", title: "This week", count: ITEMS.length, rows: ITEMS },
              { id: "b", title: "Before", count: 2, rows: ITEMS.slice(0, 2).map(older) },
            ]}
            rowState={(item) => ({
              href: `#${item.name}`,
              selected: item.name === "example/tools",
              below: item.name === "older/emulator" ? "The last five checks got no answer." : null,
            })}
            cardsBelow={1120}
            cardColumns="fit"
          />
        </Section>
      ),
    },
    {
      name: "An icon before the link, and a note under it",
      Demo: () => (
        <Section title="Watched items">
          <DataTable
            {...shared}
            columns={NOTED}
            rows={ITEMS}
            rowState={(item) => ({ href: `#${item.name}` })}
          />
        </Section>
      ),
    },
    {
      name: "Scrolls sideways instead of becoming cards",
      Demo: () => (
        <Section title="Watched items">
          <DataTable
            label="Watched items"
            columns={PLAIN}
            rows={ITEMS.slice(0, 3)}
            rowKey={({ name }) => name}
            cardsBelow={false}
          />
        </Section>
      ),
    },
    {
      name: "First load",
      Demo: () => (
        <Section title="Watched items">
          <DataTable {...shared} rows={[]} loading loadingRows={3} />
        </Section>
      ),
    },
    {
      name: "First load failed",
      Demo: () => (
        <Section title="Watched items">
          <DataTable {...shared} rows={[]} error="the server did not answer" onRetry={() => {}} />
        </Section>
      ),
    },
    {
      name: "Nothing yet",
      Demo: () => (
        <Section title="Watched items">
          <DataTable {...shared} rows={[]} empty="Nothing is watched yet" />
        </Section>
      ),
    },
    {
      name: "No match",
      Demo: () => (
        <Section title="Watched items">
          <DataTable {...shared} rows={[]} filtered />
        </Section>
      ),
    },
    {
      name: "Refresh failed",
      Demo: () => (
        <Section title="Watched items">
          <DataTable
            {...shared}
            rows={ITEMS.slice(0, 2)}
            error="the server did not answer"
            onRetry={() => {}}
          />
        </Section>
      ),
    },
    {
      name: "Stale",
      Demo: () => (
        <Section title="Watched items">
          <DataTable {...shared} rows={ITEMS.slice(0, 2)} stale />
        </Section>
      ),
    },
    {
      name: "A watch list, edited in place",
      solo: true,
      Demo: () => (
        <Alone title="Watch list">
          <WatchList editing="sample/late-arrival" gone={["sample/tile-engine"]} />
        </Alone>
      ),
    },
    {
      name: "Accounts with rows of several lines",
      solo: true,
      Demo: () => (
        <Alone title="Accounts">
          <Accounts />
        </Alone>
      ),
    },
    {
      name: "70 compact rows with a wide drawing",
      solo: true,
      Demo: () => (
        <Alone title="Services">
          <Services />
        </Alone>
      ),
    },
    { name: "Under a banner, the strip and tabs that stay", solo: true, Demo: Stacked },
  ],
} satisfies GalleryPage;
