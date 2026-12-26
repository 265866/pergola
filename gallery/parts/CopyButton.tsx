import { CopyButton, Dialog } from "../../index";
import { CopyControl, type CopyControlProps } from "../../src/controls/CopyButton";
import type { GalleryPage } from "../types";

const VALUE = "it_01hq8z6y4f7m";

/** A button that is held in one state, with a clipboard that never works. */
const held = (state: "idle" | "copied" | "failed", rest: Partial<CopyControlProps> = {}) => (
  <CopyControl
    value={VALUE}
    label="Copy id"
    {...rest}
    clipboard={{ state, copy: async () => false }}
  />
);

export default {
  part: "CopyButton",
  states: [
    {
      name: "Icon, and with its label",
      Demo: () => (
        <div className="g-row">
          <CopyButton value={VALUE} label="Copy id" />
          <CopyButton value={VALUE} label="Copy id" size="sm" />
          <CopyButton value={VALUE} label="Copy id" showLabel />
        </div>
      ),
    },
    {
      name: "Copied",
      Demo: () => (
        <div className="g-row">
          {held("copied")}
          {held("copied", { showLabel: true })}
        </div>
      ),
    },
    {
      name: "Quiet, until the row has the pointer or focus",
      Demo: () => (
        <div className="g-row">
          <span className="g-text">{VALUE}</span>
          <CopyButton value={VALUE} label="Copy quiet id" quiet />
        </div>
      ),
    },
    {
      name: "Blocked by the browser, and by the app",
      Demo: () => (
        <div className="g-row">
          {held("failed", { label: "Copy by hand", showLabel: true })}
          {held("idle", { label: "Copy key", disabledReason: "It was shown once." })}
        </div>
      ),
    },
    {
      name: "In a dialog",
      solo: true,
      Demo: () => (
        <>
          <main className="g-frame">
            <h1 className="g-text">Keys</h1>
          </main>
          <Dialog open onClose={() => {}} title="Your new key" size="sm">
            <div className="g-row">
              <span className="g-text">{VALUE}</span>
              <CopyButton value={VALUE} label="Copy key" showLabel />
            </div>
          </Dialog>
        </>
      ),
    },
  ],
} satisfies GalleryPage;
