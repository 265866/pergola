import { Button, DataTable, Page, Section } from "pergola";
import { useState } from "react";

/** A second page, fetched when it is opened, with a table and an action as most have. */
export function Later() {
  const [rows, setRows] = useState<readonly { id: string; name: string }[]>([]);
  const add = () => setRows([...rows, { id: `${rows.length}`, name: "Another" }]);
  return (
    <Page title="Items" actions={[{ id: "add", label: "Add", onSelect: add }]}>
      <Section title="All" end={<Button onClick={() => setRows([])}>Clear</Button>}>
        <DataTable
          label="Items"
          rows={rows}
          rowKey={(row) => row.id}
          columns={[{ id: "name", header: "Name", cell: (row) => row.name }]}
        />
      </Section>
    </Page>
  );
}
