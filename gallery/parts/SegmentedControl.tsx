import { useState } from "react";
import {
  IconChart,
  IconList,
  type Segment,
  SegmentedControl,
  type SegmentedControlProps,
} from "../../index";
import type { GalleryPage } from "../types";

function Choice({
  start = null,
  ...rest
}: Omit<SegmentedControlProps, "value" | "onChange"> & { start?: string | null }) {
  const [value, setValue] = useState(start);
  return <SegmentedControl value={value} onChange={setValue} {...rest} />;
}

const ranges: Segment[] = [
  { value: "24h", label: "24 h" },
  { value: "7d", label: "7 d" },
  { value: "30d", label: "30 d", disabledReason: "Kept for 14 days." },
  { value: "all", label: "All" },
];

const statuses: Segment[] = [
  { value: "all", label: "All", count: 6 },
  { value: "failing", label: "Failing", count: 1 },
  { value: "gone", label: "Taken down", count: 0 },
];

export default {
  part: "SegmentedControl",
  states: [
    { name: "Range", Demo: () => <Choice label="Range" options={ranges} start="7d" /> },
    {
      name: "Nothing chosen yet, and wrong",
      Demo: () => (
        <div className="g-row">
          <Choice label="Condition" options={ranges.slice(0, 2)} />
          <Choice label="Condition" options={ranges.slice(0, 2)} invalid />
        </div>
      ),
    },
    {
      name: "Icons only, small",
      Demo: () => (
        <Choice
          label="View"
          size="sm"
          start="list"
          options={[
            { value: "list", label: "List", icon: <IconList size={14} />, iconOnly: true },
            { value: "chart", label: "Chart", icon: <IconChart size={14} />, iconOnly: true },
          ]}
        />
      ),
    },
    {
      name: "Counts, without the empty one",
      Demo: () => <Choice label="Status" options={statuses} start="failing" hideEmpty />,
    },
    {
      name: "Counts, as links",
      Demo: () => (
        <SegmentedControl
          label="Status"
          value="failing"
          options={statuses.map((option) => ({ ...option, href: `#${option.value}` }))}
        />
      ),
    },
    {
      name: "Full width",
      Demo: () => (
        <div className="g-column">
          <Choice
            label="Copy"
            block
            start="releases"
            options={[
              { value: "code", label: "Code" },
              { value: "releases", label: "Code and releases" },
              { value: "all", label: "Everything" },
            ]}
          />
        </div>
      ),
    },
    {
      name: "Many, on one line that scrolls",
      Demo: () => (
        <Choice
          label="Kind"
          overflow="scroll"
          start="Repositories"
          options={[
            "Repositories",
            "Models",
            "Releases",
            "Packages",
            "Containers",
            "Documents",
          ].map((name) => ({ value: name, label: name, count: name.length }))}
        />
      ),
    },
  ],
} satisfies GalleryPage;
