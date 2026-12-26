import { useState } from "react";
import { DataTable, Section, type TableSort } from "../../index";
import { ITEMS } from "../data";
import { COLUMNS } from "../example/columns";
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

export default {
  part: "DataTable",
  states: [
    { name: "Sorted, whole rows are links", Demo: Sorted },
    {
      name: "Compact, in groups",
      Demo: () => (
        <Section title="Watched items">
          <DataTable
            {...shared}
            density="compact"
            groups={(["repository", "model"] as const).map((kind) => {
              const rows = ITEMS.filter((item) => item.kind === kind);
              return { id: kind, title: kind, count: rows.length, rows };
            })}
          />
        </Section>
      ),
    },
    {
      name: "Row states",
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
              if (item.status === "failing")
                return { below: "The last five checks got no answer." };
              return {};
            }}
          />
        </Section>
      ),
    },
    {
      name: "First load",
      Demo: () => (
        <Section title="Watched items">
          <DataTable {...shared} rows={[]} loading />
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
            rows={ITEMS}
            error="the server did not answer"
            onRetry={() => {}}
          />
        </Section>
      ),
    },
  ],
} satisfies GalleryPage;
