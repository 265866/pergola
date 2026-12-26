import { useState } from "react";
import { Dialog, FormField, Select, type SelectOption, type SelectProps } from "../../index";
import type { GalleryPage } from "../types";

const options: SelectOption[] = [
  { value: "hour", label: "Every hour" },
  { value: "day", label: "Every day" },
  { value: "month", label: "Once a month, on the first day" },
  { value: "live", label: "All the time", disabledReason: "Needs a paid plan" },
];

const grouped: SelectOption[] = [
  { value: "any", label: "Any server" },
  { value: "one", label: "Server one", group: "Home" },
  { value: "two", label: "Server two", group: "Home" },
  { value: "three", label: "Server three", group: "Rented" },
];

function Field({ start = "hour", ...rest }: Partial<SelectProps> & { start?: string | null }) {
  const [value, setValue] = useState<string | null>(start);
  return (
    <Select
      label="Check"
      options={options}
      placeholder="Choose"
      {...rest}
      value={value}
      onChange={setValue}
    />
  );
}

export default {
  part: "Select",
  states: [
    { name: "Chosen", Demo: () => <Field /> },
    { name: "Nothing chosen", Demo: () => <Field start={null} /> },
    {
      name: "A value that is not in the list",
      Demo: () => (
        <div className="g-row">
          <Field start="week" />
          <Field start="week" missingLabel={(value) => `Every ${value}, from an older version`} />
        </div>
      ),
    },
    {
      name: "Small, with words before it, and with headings",
      Demo: () => (
        <div className="g-row">
          <Field size="sm" prefix="Sort:" />
          <Field options={grouped} start="two" />
        </div>
      ),
    },
    {
      name: "Wrong, and disabled",
      Demo: () => (
        <div className="g-row">
          <Field invalid />
          <Field disabled />
        </div>
      ),
    },
    {
      name: "The browser's own, everywhere",
      Demo: () => (
        <div className="g-row">
          <Field native="always" />
          <Field native="always" start={null} />
          <Field native="always" options={grouped} start="two" prefix="On" />
        </div>
      ),
    },
    {
      name: "In a field",
      Demo: () => (
        <div className="g-column">
          <FormField label="Check" hint="More often uses more data.">
            <Field />
          </FormField>
        </div>
      ),
    },
    {
      name: "In a dialog",
      solo: true,
      Demo: () => (
        <>
          <main className="g-frame">
            <h1 className="g-text">Items</h1>
          </main>
          <Dialog open onClose={() => {}} title="Checks" size="sm">
            <FormField label="Check">
              <Field native="never" />
            </FormField>
          </Dialog>
        </>
      ),
    },
  ],
} satisfies GalleryPage;
