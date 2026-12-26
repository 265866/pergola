import { useState } from "react";
import { Switch, type SwitchProps } from "../../index";
import type { GalleryPage } from "../types";

function Works({ start = true, ...rest }: Partial<SwitchProps> & { start?: boolean }) {
  const [on, setOn] = useState(start);
  return <Switch label="Send alerts" checked={on} onChange={setOn} {...rest} />;
}

export default {
  part: "Switch",
  states: [
    { name: "On", Demo: () => <Works /> },
    {
      name: "Off, with a description",
      Demo: () => <Works start={false} label="Keep releases" description="Uses more space." />,
    },
    { name: "Saving", Demo: () => <Works busy /> },
    { name: "Failed", Demo: () => <Works error="The server refused it. Try again." /> },
    {
      name: "Locked, on and off",
      Demo: () => (
        <div className="g-row">
          <Works lockedReason="Set by the server." />
          <Works start={false} lockedReason="Set by the server." />
        </div>
      ),
    },
    {
      name: "Says what on and off mean",
      Demo: () => <Works label="Checks" stateText={{ on: "Running", off: "Paused" }} />,
    },
    {
      name: "Small, and with the label first",
      Demo: () => (
        <div className="g-row">
          <Works size="sm" label="Auto refresh" />
          <Works size="sm" label="Auto refresh" labelSide="start" start={false} />
        </div>
      ),
    },
    {
      name: "A long label",
      Demo: () => (
        <div className="g-column">
          <Works
            label="Send an alert when an item has been failing for longer than a whole day"
            description="/srv/copies/a-folder-with-a-very-long-name-that-never-breaks-anywhere-at-all"
          />
        </div>
      ),
    },
  ],
} satisfies GalleryPage;
