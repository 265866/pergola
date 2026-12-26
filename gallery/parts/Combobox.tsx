import { useState } from "react";
import {
  Combobox,
  type ComboboxOption,
  type ComboboxPickProps,
  Dialog,
  FormField,
} from "../../index";
import { ITEMS } from "../data";
import type { GalleryPage } from "../types";

const items: ComboboxOption[] = ITEMS.map(({ name, kind }) => ({
  value: name,
  label: name,
  group: kind === "model" ? "Models" : "Repositories",
}));

const more: ComboboxOption[] = Array.from({ length: 40 }, (_, index) => ({
  value: `sample/part-${index + 1}`,
  label: `sample/part-${index + 1}`,
  group: "Parts",
}));

const people: ComboboxOption[] = [
  {
    value: "it_01hq8z6y4f7mit_01hq8z6y4f7mit_01hq8z6y4f7m",
    label: "Robin",
    detail: "it_01hq8z6y4f7mit_01hq8z6y4f7mit_01hq8z6y4f7m",
    hint: "Owner",
  },
  { value: "it_02", label: "Sam", detail: "it_02ab6c8d0e1f", hint: "Reader" },
  { value: "it_03", label: "Kim", disabledReason: "Has not accepted yet" },
];

function Pick({ start = null, ...rest }: Partial<ComboboxPickProps> & { start?: string | null }) {
  const [value, setValue] = useState(start);
  return (
    <div className="g-column">
      <Combobox
        label="Item"
        placeholder="Choose an item"
        options={[...items, ...more]}
        {...rest}
        value={value}
        onChange={setValue}
      />
    </div>
  );
}

function Creates() {
  const [names, setNames] = useState(["nightly", "staging"]);
  const [value, setValue] = useState<string | null>(null);
  return (
    <div className="g-column">
      <Combobox
        label="Tag"
        placeholder="Choose or make a tag"
        options={names.map((name) => ({ value: name, label: name }))}
        value={value}
        onChange={setValue}
        onCreate={(name) => {
          setNames((all) => [...all, name]);
          setValue(name);
        }}
      />
    </div>
  );
}

function Free({ start = "", defaultOpen = false }: { start?: string; defaultOpen?: boolean }) {
  const [value, setValue] = useState(start);
  const [picked, setPicked] = useState("");
  return (
    <div className="g-column">
      <Combobox
        mode="free"
        mono
        label="Address"
        placeholder="example/tools"
        options={items}
        value={value}
        onChange={setValue}
        onPick={(option) => setPicked(option.label)}
        defaultOpen={defaultOpen}
      />
      {picked ? <p className="g-text">Picked {picked}</p> : null}
    </div>
  );
}

const solo = (name: string, Shown: () => React.ReactNode) => ({
  name,
  solo: true,
  Demo: () => (
    <main className="g-frame">
      <h1 className="g-text">Items</h1>
      <Shown />
    </main>
  ),
});

export default {
  part: "Combobox",
  states: [
    { name: "Picks from a list", Demo: () => <Pick start="example/tools" /> },
    { name: "Nothing chosen, small", Demo: () => <Pick size="sm" /> },
    {
      name: "Typed in place",
      Demo: () => <Pick label="Item in place" trigger="input" start="example/tools" />,
    },
    { name: "A value that is not in the list", Demo: () => <Pick start="example/old" /> },
    {
      name: "Wrong, and disabled",
      Demo: () => (
        <div className="g-column">
          <Pick invalid />
          <Pick disabled start="example/tools" />
        </div>
      ),
    },
    { name: "Makes a new one", Demo: Creates },
    { name: "Free text with suggestions", Demo: () => <Free /> },
    solo("Open, with headings", () => <Pick start="example/tools" defaultOpen />),
    solo("A second line, a hint and a blocked option", () => (
      <Pick label="Person" options={people} start="it_02" defaultOpen />
    )),
    solo("Loading", () => <Pick options={[]} loading searchFrom={0} defaultOpen />),
    solo("Nothing to choose from", () => <Pick options={[]} searchFrom={0} defaultOpen />),
    {
      name: "In a dialog",
      solo: true,
      Demo: () => (
        <>
          <main className="g-frame">
            <h1 className="g-text">Items</h1>
          </main>
          <Dialog open onClose={() => {}} title="Move the copy" size="sm" closeOnOutside>
            <FormField label="Item">
              <Pick start="example/tools" />
            </FormField>
          </Dialog>
        </>
      ),
    },
  ],
} satisfies GalleryPage;
