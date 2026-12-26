import {
  Button,
  Dialog,
  FormField,
  Menu,
  Page,
  Section,
  Select,
  Switch,
  TextField,
  ToastHost,
  toast,
} from "pergola";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { Shell } from "./shared/shell";

const EVERY = [
  { value: "hour", label: "Every hour" },
  { value: "day", label: "Every day" },
];

function Form() {
  const [name, setName] = useState("");
  const [every, setEvery] = useState("hour");
  const [on, setOn] = useState(true);
  const [open, setOpen] = useState(false);
  const save = () => {
    setOpen(false);
    toast({ tone: "ok", title: "Saved" });
  };
  return (
    <Page title="New watch">
      <Section title="Details" frame="padded">
        <FormField label="Name" hint="Shown in the list.">
          <TextField value={name} onValueChange={setName} />
        </FormField>
        <FormField label="Check">
          <Select value={every} onChange={setEvery} options={EVERY} />
        </FormField>
        <Switch label="Send alerts" checked={on} onChange={setOn} />
        <Menu
          label="More"
          items={[{ id: "copy", label: "Copy settings", onSelect: () => setName("Copy") }]}
        />
        <Button variant="primary" onClick={() => setOpen(true)}>
          Save
        </Button>
      </Section>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Save this watch?"
        footer={
          <Button variant="primary" onClick={save}>
            Save
          </Button>
        }
      />
      <ToastHost />
    </Page>
  );
}

const root = document.getElementById("root");
if (root)
  createRoot(root).render(
    <Shell>
      <Form />
    </Shell>,
  );
