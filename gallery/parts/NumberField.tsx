import { useState } from "react";
import { NumberField, type NumberFieldProps } from "../../index";
import type { GalleryPage } from "../types";

function Field({ start, ...rest }: { start: string } & Partial<NumberFieldProps>) {
  const [text, setText] = useState(start);
  const [saved, setSaved] = useState("60");
  return (
    <div className="g-column">
      <NumberField
        label="Check every"
        value={text}
        onValueChange={setText}
        savedValue={saved}
        onCommit={(number) => setSaved(String(number))}
        min={5}
        max={1440}
        integer
        unit="minutes"
        {...rest}
      />
    </div>
  );
}

export default {
  part: "NumberField",
  states: [
    { name: "Valid", Demo: () => <Field start="60" /> },
    {
      name: "With an easier way to read it",
      Demo: () => <Field start="150" reading="2 h 30 min" />,
    },
    { name: "Empty", Demo: () => <Field start="" placeholder="60" /> },
    { name: "Unreadable text stays", Demo: () => <Field start="12e" /> },
    { name: "Not whole", Demo: () => <Field start="7.5" /> },
    { name: "Out of range", Demo: () => <Field start="2" /> },
    {
      name: "Money",
      Demo: () => (
        <Field start="19.99" label="Price" prefix="$" unit={null} integer={false} min={0} />
      ),
    },
    { name: "Locked", Demo: () => <Field start="60" lockedReason="Set by the server." /> },
  ],
} satisfies GalleryPage;
