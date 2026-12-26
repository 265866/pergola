import { useEffect } from "react";
import { Button, clearToasts, ToastHost, type ToastOptions, toast } from "../../index";
import type { GalleryPage } from "../types";

function Shown({ toasts }: { toasts: readonly ToastOptions[] }) {
  useEffect(() => {
    for (const options of toasts) toast(options);
    return clearToasts;
  }, [toasts]);
  return (
    <main className="g-frame">
      <h1 className="g-text">Items</h1>
      <div className="g-row">
        <Button onClick={() => toast({ tone: "ok", title: "Copied example/tools" })}>Copy</Button>
        <Button
          onClick={() =>
            toast({
              title: "Removed sample/tile-engine",
              action: { id: "undo", label: "Undo", onSelect: () => {} },
            })
          }
        >
          Remove
        </Button>
        <Button
          onClick={() =>
            toast({ tone: "danger", title: "Could not save", detail: "The server did not answer." })
          }
        >
          Save
        </Button>
      </div>
      <ToastHost />
    </main>
  );
}

const three: ToastOptions[] = [
  { tone: "ok", title: "Copied example/tools", duration: false },
  {
    title: "Removed sample/tile-engine",
    action: { id: "undo", label: "Undo", onSelect: () => {} },
    duration: false,
  },
  { tone: "danger", title: "Could not save", detail: "The server did not answer." },
];

const long: ToastOptions[] = [
  {
    tone: "warning",
    title: "Two items have the same address, so only the first one will be checked from now on",
    detail:
      "/srv/copies/a-folder-with-a-very-long-name-that-never-breaks-anywhere-at-all-not-even-here",
    action: { id: "open", label: "Open example/tools", href: "#example-tools" },
  },
];

const none: ToastOptions[] = [];

export default {
  part: "Toast",
  states: [
    { name: "Three at once", solo: true, Demo: () => <Shown toasts={three} /> },
    { name: "Long and unbroken text", solo: true, Demo: () => <Shown toasts={long} /> },
    { name: "Opened by hand", solo: true, Demo: () => <Shown toasts={none} /> },
  ],
} satisfies GalleryPage;
