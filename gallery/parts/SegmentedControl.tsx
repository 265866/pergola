import { useState } from "react";
import { SegmentedControl } from "../../index";
import type { GalleryPage } from "../types";

function Ranges() {
  const [value, setValue] = useState<"24h" | "7d" | "30d">("7d");
  return (
    <SegmentedControl
      label="Range"
      value={value}
      onChange={setValue}
      options={[
        { value: "24h", label: "24 h" },
        { value: "7d", label: "7 d" },
        { value: "30d", label: "30 d", disabledReason: "Kept for 14 days" },
      ]}
    />
  );
}

export default {
  part: "SegmentedControl",
  states: [
    { name: "Range", Demo: Ranges },
    {
      name: "Counts, as links",
      Demo: () => (
        <SegmentedControl
          label="Status"
          value="failing"
          options={[
            { value: "all", label: "All", count: 6, href: "#all" },
            { value: "failing", label: "Failing", count: 1, href: "#failing" },
          ]}
        />
      ),
    },
  ],
} satisfies GalleryPage;
