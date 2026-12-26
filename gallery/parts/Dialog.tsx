import { useRef, useState } from "react";
import {
  Button,
  Callout,
  ConfirmDialog,
  Dialog,
  FormField,
  IconKey,
  NumberField,
  Select,
  Switch,
  TextField,
  ToastHost,
  toast,
} from "../../index";
import type { GalleryPage } from "../types";

const LINES = Array.from(
  { length: 24 },
  (_, line) => `Line ${line + 1} of a body that scrolls while the title and buttons stay.`,
);

/** The page behind, so that what a dialog does to it can be seen and tested. */
function Behind({ children }: { children?: React.ReactNode }) {
  return (
    <main className="g-frame" id="pg-main" tabIndex={-1}>
      <h1 className="g-text">Keys</h1>
      {children}
      {LINES.map((line) => (
        <p className="g-text" key={line}>
          {line}
        </p>
      ))}
    </main>
  );
}

function Form() {
  const [name, setName] = useState("staging");
  const [every, setEvery] = useState("day");
  const [days, setDays] = useState("30");
  const [on, setOn] = useState(true);
  return (
    <div className="g-column">
      <FormField label="Name" hint="Only you see it.">
        <TextField value={name} onValueChange={setName} />
      </FormField>
      <FormField label="Replace it">
        <Select
          value={every}
          onChange={setEvery}
          options={[
            { value: "day", label: "Every day" },
            { value: "month", label: "Every month" },
          ]}
        />
      </FormField>
      <FormField label="Keep it for">
        <NumberField value={days} onValueChange={setDays} savedValue="30" unit="days" integer />
      </FormField>
      <Switch label="Send alerts" checked={on} onChange={setOn} />
    </div>
  );
}

/** Everything that can be on top of a dialog, opened by hand. */
function Stacked() {
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const [keys, setKeys] = useState(["staging", "nightly"]);
  const [refuses, setRefuses] = useState(false);
  const close = () => {
    if (!refuses) setOpen(false);
  };
  return (
    <>
      <Behind>
        <div className="g-row">
          <Button variant="primary" onClick={() => setOpen(true)}>
            New key
          </Button>
          {keys.map((key) => (
            <Button key={key} onClick={() => setOpen(true)}>
              Edit {key}
            </Button>
          ))}
        </div>
      </Behind>
      <Dialog
        open={open}
        onClose={close}
        title="New key"
        footer={
          <>
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="danger-quiet" onClick={() => setAsking(true)}>
              Delete staging
            </Button>
            <Button
              variant="primary"
              onClick={() =>
                toast({
                  tone: "danger",
                  title: "Could not save",
                  action: { id: "again", label: "Try again", onSelect: () => {} },
                })
              }
            >
              Create key
            </Button>
          </>
        }
      >
        <div className="g-column">
          <Form />
          <Switch label="Refuse to close" checked={refuses} onChange={setRefuses} />
        </div>
      </Dialog>
      <ConfirmDialog
        open={asking}
        title="Delete the staging key?"
        body="Anything that uses it stops working at once."
        tone="danger"
        action="Delete key"
        onResult={(confirmed) => {
          setAsking(false);
          if (!confirmed) return;
          setOpen(false);
          setKeys((all) => all.filter((key) => key !== "staging"));
        }}
      />
      <ToastHost />
    </>
  );
}

function FirstField() {
  const field = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");
  return (
    <Dialog open onClose={() => {}} title="Rename" size="sm" initialFocus={field}>
      <FormField label="New name">
        <TextField ref={field} value={value} onValueChange={setValue} />
      </FormField>
    </Dialog>
  );
}

const footer = (
  <>
    <Button>Cancel</Button>
    <Button variant="primary">Create key</Button>
  </>
);

export default {
  part: "Dialog",
  states: [
    {
      name: "Open",
      solo: true,
      Demo: () => (
        <>
          <Behind />
          <Dialog
            open
            onClose={() => {}}
            title="New key"
            icon={<IconKey size={16} />}
            description="The key is shown once, after you create it."
            footer={footer}
          >
            <Form />
          </Dialog>
        </>
      ),
    },
    {
      name: "Busy, with long content",
      solo: true,
      Demo: () => (
        <>
          <Behind />
          <Dialog
            open
            busy
            onClose={() => {}}
            title="Release notes"
            size="lg"
            status={<Callout look="line">The server is restarting.</Callout>}
            footer={
              <>
                <Button disabled>Cancel</Button>
                <Button variant="primary" busy busyLabel="Saving">
                  Save
                </Button>
              </>
            }
          >
            {LINES.map((line) => (
              <p className="g-text" key={line}>
                {line}
              </p>
            ))}
          </Dialog>
        </>
      ),
    },
    {
      name: "Small, focus in a field",
      solo: true,
      Demo: () => (
        <>
          <Behind />
          <FirstField />
        </>
      ),
    },
    {
      name: "Long and unbroken text",
      solo: true,
      Demo: () => (
        <>
          <Behind />
          <Dialog
            open
            onClose={() => {}}
            title="Rename a-key-with-a-very-long-name-that-never-breaks-anywhere-at-all"
            description="/srv/copies/a-folder-with-a-very-long-name-that-never-breaks-anywhere-at-all"
            footer={
              <>
                <Button>Keep the name that it has now</Button>
                <Button variant="primary">Rename it here and on every other server too</Button>
              </>
            }
          >
            it_01hq8z6y4f7mit_01hq8z6y4f7mit_01hq8z6y4f7mit_01hq8z6y4f7mit_01hq8z6y4f7m
          </Dialog>
        </>
      ),
    },
    { name: "Opened by hand", solo: true, Demo: Stacked },
  ],
} satisfies GalleryPage;
