import {
  AppShell,
  DataTable,
  Page,
  PergolaProvider,
  Section,
  type TableColumn,
  usePoll,
} from "pergola";
import { readChanges } from "pergola/poll";
import { answerPolls } from "pergola/poll-server";
import "./index.css";

interface Item {
  id: string;
  size: number;
}

const columns: readonly TableColumn<Item>[] = [
  {
    id: "name",
    header: "Item",
    cell: (item) => item.id,
    sort: "asc",
    sortValue: (item) => item.id,
  },
  { id: "size", header: "Size", cell: (item) => item.size, kind: "number" },
];
const items = Array.from({ length: 70 }, (_, index) => ({ id: `item-${index}`, size: index }));
const answer = answerPolls();
/** Stands in for a server, so the page asks for nothing. */
const read = readChanges<Item[]>(async ({ headers }) => {
  const {
    status,
    headers: sent,
    body,
  } = answer({
    key: "items",
    data: items,
    ifNoneMatch: headers["If-None-Match"],
    accept: headers.Accept,
  });
  return new Response(body, { status, headers: sent });
});

export function App() {
  const { data, updatedAt, reload } = usePoll({ key: "items", read, every: 15_000 });
  return (
    <PergolaProvider>
      <AppShell
        brand="Lookout"
        nav={[
          { label: "Overview", href: "/" },
          { label: "Alerts", href: "/alerts" },
        ]}
        currentPath="/"
        version="v0.3.0"
      >
        <Page title="Overview" updatedAt={updatedAt} onRefresh={reload}>
          <Section title="Items" count={data?.length}>
            <DataTable label="Items" columns={columns} rows={data ?? []} rowKey={({ id }) => id} />
          </Section>
        </Page>
      </AppShell>
    </PergolaProvider>
  );
}

export default App;
