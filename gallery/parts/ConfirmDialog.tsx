import { useRef, useState } from "react";
import { Button, ConfirmDialog, type ConfirmDialogProps, ConfirmHost, confirm } from "../../index";
import type { GalleryPage } from "../types";

const solo = (name: string, props: Omit<ConfirmDialogProps, "open" | "onResult">) => ({
  name,
  solo: true,
  Demo: () => (
    <>
      <main className="g-frame">
        <h1 className="g-text">Keys</h1>
      </main>
      <ConfirmDialog open onResult={() => {}} {...props} />
    </>
  ),
});

function Asked() {
  const [answer, setAnswer] = useState("Nothing asked yet");
  const tries = useRef(0);
  const ask = async () => {
    const confirmed = await confirm({
      title: "Delete the staging key?",
      tone: "danger",
      action: "Delete key",
      onConfirm: async () => {
        tries.current += 1;
        await new Promise((resolve) => setTimeout(resolve, 300));
        if (tries.current === 1) throw new Error("The server did not answer.");
      },
    });
    setAnswer(confirmed ? "Deleted" : "Kept");
  };
  return (
    <main className="g-frame">
      <h1 className="g-text">Keys</h1>
      <div className="g-row">
        <Button onClick={ask}>Delete staging</Button>
      </div>
      <p className="g-text">{answer}</p>
      <ConfirmHost />
    </main>
  );
}

export default {
  part: "ConfirmDialog",
  states: [
    solo("Danger, with facts", {
      title: "Delete the staging key?",
      body: "Anything that uses it stops working at once.",
      facts: [
        { label: "Last used", value: "2 min ago" },
        { label: "Used by", value: "example/tools" },
      ],
      warning: "This cannot be undone.",
      tone: "danger",
      action: "Delete key",
    }),
    solo("Old and new values", {
      title: "Save 2 changes?",
      changes: [
        { label: "Check every", from: "60 min", to: "30 min" },
        { label: "Keep copies for", from: "30 days", to: "90 days" },
      ],
      action: "Save changes",
    }),
    solo("Type to confirm", {
      title: "Delete the staging key?",
      typeToConfirm: "staging",
      tone: "danger",
      action: "Delete key",
    }),
    solo("Only tells", {
      title: "The copy is ready",
      body: "It is in /srv/copies.",
      tellOnly: true,
      action: "Got it",
    }),
    { name: "Asked from code, and failing once", solo: true, Demo: Asked },
  ],
} satisfies GalleryPage;
