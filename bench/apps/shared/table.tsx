import {
  DataTable,
  formatBytes,
  RelativeTime,
  StatusLabel,
  type TableColumn,
  type TableSort,
} from "pergola";
import type { Item } from "./data";

const STATUS = {
  gone: { tone: "danger", word: "Taken down", order: 0 },
  failing: { tone: "warning", word: "Failing", order: 1 },
  up: { tone: "ok", word: "Up", order: 2 },
} as const;

const COLUMNS: readonly TableColumn<Item>[] = [
  {
    id: "name",
    header: "Item",
    cell: (item) => item.name,
    width: "40%",
    card: { line: 1 },
    sort: "asc",
    sortValue: (item) => item.name,
  },
  {
    id: "status",
    header: "Status",
    cell: (item) => (
      <StatusLabel tone={STATUS[item.status].tone} look="dot">
        {STATUS[item.status].word}
      </StatusLabel>
    ),
    card: { line: 1, side: "end" },
    sort: "asc",
    sortValue: (item) => STATUS[item.status].order,
  },
  {
    id: "copied",
    header: "Last copy",
    cell: (item) => <RelativeTime at={item.copiedAt} />,
    kind: "muted",
    priority: 2,
    card: { line: 2 },
    sort: "desc",
    sortValue: (item) => item.copiedAt,
  },
  {
    id: "size",
    header: "Size",
    cell: (item) => formatBytes(item.bytes),
    kind: "number",
    width: "90px",
    card: { line: 2, side: "end" },
    sort: "desc",
    sortValue: (item) => item.bytes,
  },
];

export interface ItemTableProps {
  items: readonly Item[];
  loading?: boolean;
  sort?: TableSort | null;
  onSortChange?: (sort: TableSort) => void;
}

export function ItemTable({ items, ...rest }: ItemTableProps) {
  return (
    <DataTable
      label="Watched items"
      columns={COLUMNS}
      rows={items}
      rowKey={(item) => item.name}
      rowState={(item) => ({ href: `/items/${item.name}` })}
      {...rest}
    />
  );
}
