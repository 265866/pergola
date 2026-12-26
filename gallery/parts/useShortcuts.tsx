import { useState } from "react";
import { useShortcuts } from "../../index";
import type { GalleryPage } from "../types";

function Demo() {
  const [count, setCount] = useState(0);
  useShortcuts([
    {
      keys: "j",
      label: "Next row",
      run: () => setCount((value) => value + 1),
    },
  ]);
  return <p className="g-text">J pressed {count} times.</p>;
}

export default { part: "useShortcuts", states: [{ name: "Press J", Demo }] } satisfies GalleryPage;
