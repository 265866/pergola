import { useState } from "react";
import { NumberField } from "../../index";
import type { GalleryPage } from "../types";

function Field({ start }: { start: string }) {
  const [text, setText] = useState(start);
  return (
    <div className="g-column">
      <NumberField
        label="Check every"
        value={text}
        onValueChange={setText}
        savedValue="60"
        min={5}
        max={1440}
        integer
        unit="minutes"
      />
    </div>
  );
}

export default {
  part: "NumberField",
  states: [
    { name: "Valid", Demo: () => <Field start="60" /> },
    { name: "Unreadable text stays", Demo: () => <Field start="12e" /> },
    { name: "Out of range", Demo: () => <Field start="2" /> },
  ],
} satisfies GalleryPage;
