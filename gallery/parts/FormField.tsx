import { useState } from "react";
import {
  Button,
  FieldGroup,
  FormField,
  type FormFieldProps,
  focusFirstInvalid,
  Select,
  TextField,
} from "../../index";
import type { GalleryPage } from "../types";

function Named({ start = "lookout", ...field }: Partial<FormFieldProps> & { start?: string }) {
  const [value, setValue] = useState(start);
  return (
    <FormField label="Name" {...field}>
      <TextField value={value} onValueChange={setValue} />
    </FormField>
  );
}

function Refused() {
  const [value, setValue] = useState("");
  const [tried, setTried] = useState(false);
  const wrong = tried && value.trim() === "";
  return (
    <form
      className="g-column"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        setTried(true);
        setTimeout(() => focusFirstInvalid(form));
      }}
    >
      <FormField label="Address" required reserveError error={wrong && "Enter an address."}>
        <TextField value={value} onValueChange={setValue} />
      </FormField>
      <div className="g-row">
        <Button type="submit" variant="primary">
          Add item
        </Button>
      </div>
    </form>
  );
}

export default {
  part: "FormField",
  states: [
    {
      name: "Hint, error, warning",
      Demo: () => (
        <div className="g-column">
          <Named hint="Shown in alerts." optional />
          <Named error="Another item has this name." hint="Shown in alerts." required />
          <Named
            warning="It is already used on another server."
            tag="Edited"
            action={<Button variant="link">Use default</Button>}
          />
        </div>
      ),
    },
    { name: "A line kept for the error, and a refused form", Demo: Refused },
    {
      name: "A hidden label, and a long one",
      Demo: () => (
        <div className="g-column">
          <Named hideLabel hint="The label is only read out." />
          <Named
            label="Where the copies of a repository go when its first server cannot be reached"
            error="/srv/copies/a-folder-with-a-very-long-name-that-never-breaks-anywhere-at-all"
          />
        </div>
      ),
    },
    {
      name: "An input of the app's own",
      Demo: () => (
        <div className="g-column">
          <FormField label="Color" hint="The library only wires it up." width="sm">
            {(control) => <input type="color" defaultValue="#7db1ff" {...control} />}
          </FormField>
        </div>
      ),
    },
    {
      name: "Group",
      Demo: () => (
        <div className="g-column">
          <FieldGroup legend="Quiet hours" direction="row" hint="No alerts between these.">
            <Named label="From" start="22:00" />
            <Named label="To" start="07:00" />
          </FieldGroup>
          <FieldGroup legend="Copies" error="Choose where they go.">
            <Named label="Folder" start="/srv/copies" />
            <FormField label="How often">
              <Select
                value="day"
                onChange={() => {}}
                options={[
                  { value: "hour", label: "Every hour" },
                  { value: "day", label: "Every day" },
                ]}
              />
            </FormField>
          </FieldGroup>
        </div>
      ),
    },
  ],
} satisfies GalleryPage;
