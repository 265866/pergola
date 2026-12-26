import { useState } from "react";
import { Button, Keys, ShortcutSheet, useShortcuts } from "../../index";
import type { GalleryPage } from "../types";

/** Without a list of its own, the sheet shows what works on the page right now. */
function Live() {
  const [open, setOpen] = useState(false);
  const [row, setRow] = useState(1);
  useShortcuts([
    { keys: "?", label: "Show this list", run: () => setOpen(true) },
    { keys: ["j", "ArrowDown"], label: "Next row", group: "Rows", run: () => setRow(row + 1) },
  ]);
  return (
    <main className="g-frame">
      <h1 className="g-text">Items</h1>
      <p className="g-text">Row {row}</p>
      <div className="g-row">
        <Button onClick={() => setOpen(true)}>Shortcuts</Button>
      </div>
      <ShortcutSheet open={open} onClose={() => setOpen(false)} />
    </main>
  );
}

export default {
  part: "ShortcutSheet",
  states: [
    {
      name: "Keys",
      Demo: () => (
        <div className="g-row">
          <Keys keys="Mod+b" />
          <Keys keys="Shift+ArrowDown" />
          <Keys keys="g o" />
          <Keys keys="?" />
        </div>
      ),
    },
    {
      name: "Open",
      solo: true,
      Demo: () => (
        <>
          <main className="g-frame">
            <h1 className="g-text">Items</h1>
          </main>
          <ShortcutSheet
            open
            onClose={() => {}}
            note="They do nothing while you type."
            shortcuts={[
              { keys: "?", label: "Show this list" },
              { keys: "/", label: "Search", group: "Page" },
              { keys: ["j", "ArrowDown"], label: "Next row", group: "Page" },
              { keys: "Mod+Enter", label: "Save", group: "Page" },
              { keys: "g o", label: "Go to Overview", group: "Go to" },
              {
                keys: "g w",
                label: "Go to a page with a very long name that needs more than one line",
                group: "Go to",
              },
            ]}
          />
        </>
      ),
    },
    { name: "What works on the page now", solo: true, Demo: Live },
  ],
} satisfies GalleryPage;
