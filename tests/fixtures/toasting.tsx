import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  AppShell,
  Button,
  clearToasts,
  Dialog,
  dismissToast,
  Page,
  PergolaProvider,
  ToastHost,
  type ToastOptions,
  toast,
} from "../../index";

/**
 * Dialogs of three heights, and some that are not the library's, for toasts to come over: one like a sheet, a small one
 * that a test moves, one that stays in the page hidden, and the browser's own. With `?shell` a frame with a menu.
 */

type Kind = "short" | "long" | "buttons" | "foreign" | "small" | "hidden" | "native";
const OWN: readonly (Kind | null)[] = ["short", "long", "buttons"];
const NAV = Array.from({ length: 8 }, (_, index) => ({
  label: `Page ${index}`,
  href: `#${index}`,
}));
const LINES = Array.from({ length: 40 }, (_, line) => `Line ${line}`);
const heard: string[] = [];
const say = (what: string) => () => void heard.push(what);

function Native() {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => box.current?.showModal(), []);
  return (
    <dialog ref={box} aria-label="Native">
      <button type="button">In it</button>
    </dialog>
  );
}

function Framed() {
  Object.assign(window, { heard, toast, clearToasts });
  return (
    <PergolaProvider>
      <AppShell brand="Lookout" nav={NAV} currentPath="#0" overlays={<ToastHost />}>
        <Page title="Overview" />
      </AppShell>
    </PergolaProvider>
  );
}

function App() {
  const [kind, setKind] = useState<Kind | null>(null);
  Object.assign(window, { heard, toast, clearToasts, dismissToast, show: setKind });
  const close = () => {
    heard.push("close");
    setKind(null);
  };
  return (
    <PergolaProvider>
      <button
        type="button"
        id="under"
        style={{ position: "fixed", inset: 0 }}
        onClick={say("page")}
      >
        Page
      </button>
      <ToastHost />
      <Dialog
        open={OWN.includes(kind)}
        onClose={close}
        closeOnOutside
        title="Rename the item"
        footer={
          <>
            <Button onClick={say("cancel")}>Cancel</Button>
            {kind === "buttons" ? <Button onClick={say("more")}>Look at it first</Button> : null}
            <Button variant="primary" onClick={say("save")}>
              Save
            </Button>
          </>
        }
      >
        {kind === "long"
          ? LINES.map((line) => <p key={line}>{line}</p>)
          : "A name of at least three letters."}
      </Dialog>
      {kind === "native" ? <Native /> : null}
      {kind === "small" || kind === "hidden" ? (
        <div
          id="mine"
          role="alertdialog"
          aria-label="Mine"
          style={{
            position: "fixed",
            background: "#345",
            zIndex: 50,
            ...(kind === "small"
              ? { top: 450, left: 55, width: 280, height: 80 }
              : { inset: 0, visibility: "hidden" }),
          }}
        />
      ) : null}
      {kind === "foreign" ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mine"
          style={{
            position: "fixed",
            inset: "60px 12px auto",
            height: 300,
            background: "#345",
            zIndex: 50,
          }}
        >
          <button type="button" style={{ width: "100%", height: 60 }} onClick={say("mine")}>
            Mine
          </button>
        </div>
      ) : null}
    </PergolaProvider>
  );
}

export interface Toasting {
  heard: string[];
  toast: (options: ToastOptions) => string;
  clearToasts: () => void;
  dismissToast: (id: string) => void;
  show: (kind: Kind | null) => void;
}

const root = document.getElementById("root");
if (root) createRoot(root).render(location.search === "?shell" ? <Framed /> : <App />);
