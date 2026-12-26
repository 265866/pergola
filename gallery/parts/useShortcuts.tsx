import { useState } from "react";
import { type Shortcut, useLayer, useShortcutList, useShortcuts } from "../../index";
import type { GalleryPage } from "../types";

function Demo() {
  const [last, setLast] = useState("nothing yet");
  const [layer, setLayer] = useState(false);
  useLayer(layer);
  const act = (keys: Shortcut["keys"], label: string, group: string): Shortcut => ({
    keys,
    label,
    group,
    run: () => setLast(label),
  });
  useShortcuts([
    act(["j", "ArrowDown"], "Next row", "Rows"),
    act(["k", "ArrowUp"], "Previous row", "Rows"),
    act("g o", "Go to Overview", "Pages"),
    act("?", "Show shortcuts", "Pages"),
    act("Escape", "Clear the row", "Rows"),
    { ...act("Mod+k", "Search", "Pages"), whileTyping: true },
  ]);
  const list = useShortcutList();
  return (
    <div className="g-column">
      <p className="g-text">Last one pressed: {last}.</p>
      <ul className="g-text">
        {list.map(({ keys, label, group }) => (
          <li key={label}>
            {group}: {label}, {typeof keys === "string" ? keys : keys.join(" or ")}
          </li>
        ))}
      </ul>
      <label className="g-text">
        Typing here presses nothing: <input name="typing" />
      </label>
      <label className="g-text">
        <input
          type="checkbox"
          checked={layer}
          onChange={(event) => setLayer(event.target.checked)}
        />{" "}
        A dialog is open, so the page's keys are off
      </label>
    </div>
  );
}

export default {
  part: "useShortcuts",
  states: [{ name: "Press J, G then O, or ?", Demo }],
} satisfies GalleryPage;
