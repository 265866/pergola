import { useState } from "react";
import { Combobox } from "../../index";
import { ITEMS } from "../data";
import type { GalleryPage } from "../types";

const options = ITEMS.map(({ name, kind }) => ({ value: name, label: name, group: kind }));

function Pick() {
  const [value, setValue] = useState<string | null>("example/tools");
  return <Combobox label="Item" options={options} value={value} onChange={setValue} />;
}

function Free() {
  const [value, setValue] = useState("");
  return <Combobox mode="free" label="Item" options={options} value={value} onChange={setValue} />;
}

export default {
  part: "Combobox",
  states: [
    { name: "Picks from a list", Demo: Pick },
    { name: "Free text with suggestions", Demo: Free },
  ],
} satisfies GalleryPage;
