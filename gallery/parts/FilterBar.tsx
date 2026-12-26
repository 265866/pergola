import { useState } from "react";
import { Button, FilterBar, SearchField, SegmentedControl } from "../../index";
import type { GalleryPage } from "../types";

function Demo() {
  const [text, setText] = useState("");
  const [status, setStatus] = useState<"all" | "failing">("failing");
  return (
    <FilterBar
      label="Filter items"
      search={<SearchField label="Search items" value={text} onChange={setText} />}
      result="1 of 6 items"
      active={status === "all" ? 0 : 1}
      onClear={() => setStatus("all")}
      action={<Button variant="primary">Add item</Button>}
    >
      <SegmentedControl
        label="Status"
        value={status}
        onChange={setStatus}
        options={[
          { value: "all", label: "All", count: 6 },
          { value: "failing", label: "Failing", count: 1 },
        ]}
      />
    </FilterBar>
  );
}

export default {
  part: "FilterBar",
  states: [{ name: "One filter on", Demo }],
} satisfies GalleryPage;
