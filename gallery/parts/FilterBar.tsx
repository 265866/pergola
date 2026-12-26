import { useState } from "react";
import {
  Button,
  DataTable,
  FilterBar,
  SearchField,
  Section,
  SegmentedControl,
  Select,
} from "../../index";
import { ITEMS } from "../data";
import { COLUMNS } from "../example/columns";
import type { GalleryPage } from "../types";

const STATUSES = [
  { value: "all", label: "All", count: 5 },
  { value: "failing", label: "Failing", count: 1 },
] as const;

function One() {
  const [text, setText] = useState("");
  const [status, setStatus] = useState<"all" | "failing">("failing");
  return (
    <FilterBar
      label="Filter items"
      search={<SearchField label="Search items" value={text} onChange={setText} />}
      result={status === "all" ? "5 of 5 items" : "1 of 5 items"}
      active={status === "all" ? 0 : 1}
      onClear={() => setStatus("all")}
      action={<Button variant="primary">Add item</Button>}
    >
      <SegmentedControl label="Status" value={status} onChange={setStatus} options={STATUSES} />
    </FilterBar>
  );
}

const KINDS = [
  { value: "any", label: "Any kind" },
  { value: "repository", label: "Repositories" },
  { value: "model", label: "Models with a long name" },
] as const;

function Many() {
  const [text, setText] = useState("example");
  const [kind, setKind] = useState<string>("model");
  const [owner, setOwner] = useState<string>("any");
  return (
    <FilterBar
      label="Filter copies"
      search={<SearchField label="Search copies" value={text} onChange={setText} />}
      result="12 of 1,204 copies"
      active={2}
      onClear={() => {
        setKind("any");
        setOwner("any");
      }}
    >
      <Select label="Kind" value={kind} onChange={setKind} options={KINDS} />
      <Select
        label="Owner"
        value={owner}
        onChange={setOwner}
        options={[
          { value: "any", label: "Any owner" },
          { value: "example", label: "example" },
        ]}
      />
      <Select
        label="Age"
        value="day"
        onChange={() => {}}
        options={[{ value: "day", label: "Last 24 h" }]}
      />
    </FilterBar>
  );
}

function Flush() {
  const [text, setText] = useState("nothing like this");
  return (
    <Section title="Watched items">
      <FilterBar
        look="flush"
        label="Filter watched items"
        search={
          <SearchField size="sm" label="Search watched items" value={text} onChange={setText} />
        }
        result={text === "" ? "5 items" : "0 of 5 items"}
      />
      <DataTable
        label="Watched items"
        columns={COLUMNS}
        rows={text === "" ? ITEMS : []}
        rowKey={({ name }) => name}
        filtered={text !== ""}
      />
    </Section>
  );
}

export default {
  part: "FilterBar",
  states: [
    { name: "One filter on", Demo: One },
    { name: "Several selects", Demo: Many },
    { name: "Inside a frame, with no match", Demo: Flush },
    {
      name: "Without words for the result yet",
      Demo: () => (
        <>
          <FilterBar
            label="Filter notes"
            search={<SearchField label="Search notes" value="" onChange={() => {}} />}
            result=""
          />
          <p className="g-text">What comes after it.</p>
        </>
      ),
    },
  ],
} satisfies GalleryPage;
