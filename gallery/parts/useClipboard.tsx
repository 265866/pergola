import { useEffect, useRef, useState } from "react";
import { Button, useClipboard } from "../../index";
import type { GalleryPage } from "../types";

const VALUE = "example/tools  v2\n";
const later = () => new Promise<string>((resolve) => setTimeout(resolve, 50, `${VALUE}later`));

function Demo() {
  const { state, copy, reset } = useClipboard();
  const field = useRef<HTMLTextAreaElement>(null);
  return (
    <div className="g-column">
      <div className="g-row">
        <Button onClick={() => copy(VALUE)}>Copy</Button>
        <Button onClick={() => copy(later)}>Copy something that takes a moment</Button>
        <Button onClick={reset}>Reset</Button>
      </div>
      <p className="g-text" role="status">
        State: {state}
      </p>
      <label className="g-text">
        Paste here: <textarea ref={field} name="paste" rows={2} />
      </label>
    </div>
  );
}

function InDialog() {
  const { state, copy } = useClipboard();
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open) dialog.current?.showModal();
  }, [open]);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open a dialog</Button>
      {open ? (
        <dialog ref={dialog} aria-label="A secret" onClose={() => setOpen(false)}>
          <Button onClick={() => copy("from the dialog")}>Copy in the dialog</Button>
          <p role="status">State: {state}</p>
        </dialog>
      ) : null}
    </>
  );
}

export default {
  part: "useClipboard",
  states: [
    { name: "Copy, and copy a promise", Demo },
    { name: "Inside a dialog", Demo: InDialog },
  ],
} satisfies GalleryPage;
