import { formatBytes, RelativeTime, StatusLabel, type TableColumn, type Tone } from "../../index";
import type { WatchedItem } from "../data";

const STATUS: Record<WatchedItem["status"], { tone: Tone; word: string; order: number }> = {
  gone: { tone: "danger", word: "Taken down", order: 0 },
  failing: { tone: "warning", word: "Failing", order: 1 },
  up: { tone: "ok", word: "Up", order: 2 },
};

export const COLUMNS: readonly TableColumn<WatchedItem>[] = [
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
