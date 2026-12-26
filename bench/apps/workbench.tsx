import {
  Button,
  Dialog,
  FilterBar,
  FormField,
  Menu,
  Page,
  SearchField,
  Section,
  Select,
  Switch,
  type TableSort,
  TextField,
} from "pergola";
import { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { AT, makeOverview } from "./shared/data";
import { Shell } from "./shared/shell";
import { ItemTable } from "./shared/table";

const all = makeOverview(Number(new URLSearchParams(location.search).get("rows") ?? 70)).items;

const SHOW = [
  { value: "all", label: "All kinds" },
  { value: "up", label: "Up" },
  { value: "failing", label: "Failing" },
  { value: "gone", label: "Taken down" },
];

const ACTIONS = ["Check now", "Copy the list", "Download", "Pause", "Archive", "Delete"].map(
  (label) => ({ id: label, label, danger: label === "Delete", onSelect: () => {} }),
);

/** One of each thing a person presses, above a table. */
function Workbench() {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<TableSort | null>(null);
  const [show, setShow] = useState("all");
  const [paused, setPaused] = useState(false);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const items = useMemo(() => all.filter((item) => item.name.includes(query)), [query]);
  return (
    <Page title="Items" count={all.length}>
      <FilterBar
        label="Filter items"
        search={<SearchField label="Search items" value={query} onChange={setQuery} />}
        result={`${items.length} of ${all.length} items`}
      >
        <Select label="Kind" value={show} onChange={setShow} options={SHOW} />
        <Switch label="Paused" checked={paused} onChange={setPaused} />
        <Menu label="Item actions" trigger="button" items={ACTIONS} />
        <Button onClick={() => setOpen(true)}>New item</Button>
      </FilterBar>
      <Section title="Watched items" count={items.length}>
        <ItemTable items={items} sort={sort} onSortChange={setSort} />
      </Section>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Watch a new item"
        footer={<Button variant="primary">Add</Button>}
      >
        <FormField label="Name">
          <TextField value={name} onValueChange={setName} />
        </FormField>
      </Dialog>
    </Page>
  );
}

const now = () => AT;
const root = document.getElementById("root");
if (root)
  createRoot(root).render(
    <Shell now={now}>
      <Workbench />
    </Shell>,
  );
