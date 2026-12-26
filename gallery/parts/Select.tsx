import { useState } from "react";
import { Select } from "../../index";
import type { GalleryPage } from "../types";

const options = [
  { value: "hour", label: "Every hour" },
  { value: "day", label: "Every day" },
  { value: "live", label: "All the time", disabledReason: "needs a paid plan" },
] as const;

type Every = (typeof options)[number]["value"] | "week";

function Field({ start }: { start: Every | null }) {
  const [value, setValue] = useState<Every | null>(start);
  return (
    <Select<Every>
      label="Check"
      value={value}
      onChange={setValue}
      options={options}
      placeholder="Choose"
    />
  );
}

export default {
  part: "Select",
  states: [
    { name: "Chosen", Demo: () => <Field start="hour" /> },
    { name: "Nothing chosen", Demo: () => <Field start={null} /> },
    { name: "A value that is not in the list", Demo: () => <Field start="week" /> },
  ],
} satisfies GalleryPage;
