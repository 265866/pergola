import { useState } from "react";
import { Tabs } from "../../index";
import type { GalleryPage } from "../types";

function Panels() {
  const [current, setCurrent] = useState("body");
  return (
    <Tabs
      label="Request"
      current={current}
      onChange={setCurrent}
      tabs={[
        { id: "body", label: "Body" },
        { id: "headers", label: "Headers", count: 14 },
        { id: "notes", label: "Notes", dirty: true },
      ]}
    >
      <p className="g-text">The {current} panel.</p>
    </Tabs>
  );
}

export default {
  part: "Tabs",
  states: [
    {
      name: "Pages",
      Demo: () => (
        <Tabs
          label="Item pages"
          current="code"
          tabs={[
            { id: "code", label: "Code", href: "#code" },
            { id: "copies", label: "Copies", href: "#copies", count: 42 },
            {
              id: "alerts",
              label: "Alerts",
              href: "#alerts",
              badge: { kind: "alert", label: "1" },
            },
            {
              id: "compare",
              label: "Compare",
              href: "#compare",
              disabledReason: "There is only one copy so far.",
            },
          ]}
        />
      ),
    },
    { name: "Panels", Demo: Panels },
  ],
} satisfies GalleryPage;
