import { useState } from "react";
import { Switch } from "../../index";
import type { GalleryPage } from "../types";

function Works() {
  const [on, setOn] = useState(true);
  return <Switch label="Send alerts" checked={on} onChange={setOn} />;
}

export default {
  part: "Switch",
  states: [
    { name: "On", Demo: Works },
    {
      name: "Off, with a description",
      Demo: () => (
        <Switch
          label="Keep releases"
          description="Uses more space."
          checked={false}
          onChange={() => {}}
        />
      ),
    },
    { name: "Saving", Demo: () => <Switch label="Send alerts" checked busy onChange={() => {}} /> },
    {
      name: "Locked",
      Demo: () => (
        <Switch label="Send alerts" checked lockedReason="Set by the server." onChange={() => {}} />
      ),
    },
    {
      name: "Small",
      Demo: () => <Switch size="sm" label="Auto refresh" checked onChange={() => {}} />,
    },
  ],
} satisfies GalleryPage;
