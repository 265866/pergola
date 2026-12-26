import { useEffect, useState } from "react";
import { DataTable, PergolaProvider, type TableColumn } from "../../../index";

interface Item {
  name: string;
  size: number;
}
const columns: readonly TableColumn<Item>[] = [
  { id: "name", header: "Item", cell: ({ name }) => name, width: "200px" },
  { id: "size", header: "Size", cell: ({ size }) => size, width: "56px", kind: "number" },
  { id: "note", header: "Note", cell: () => "None" },
];

function Items() {
  const [isReady, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return (
    <>
      <DataTable
        label="Items"
        columns={columns}
        rows={[{ name: "example/tools", size: 3 }]}
        rowKey={({ name }) => name}
      />
      {isReady ? <i data-ready="" /> : null}
    </>
  );
}

/** What a server of the app's own draws, and the browser takes over. */
export const table = (
  <PergolaProvider>
    <Items />
  </PergolaProvider>
);
