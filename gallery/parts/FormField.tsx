import { FieldGroup, FormField, TextField } from "../../index";
import type { GalleryPage } from "../types";

const field = <TextField value="lookout" onValueChange={() => {}} />;

export default {
  part: "FormField",
  states: [
    {
      name: "Hint, error, warning",
      Demo: () => (
        <div className="g-column">
          <FormField label="Name" hint="Shown in alerts." optional>
            {field}
          </FormField>
          <FormField label="Name" error="Another item has this name." required>
            {field}
          </FormField>
          <FormField label="Name" warning="It is already used on another server." tag="Edited">
            {field}
          </FormField>
        </div>
      ),
    },
    {
      name: "An input of the app's own",
      Demo: () => <FormField label="Address">{(control) => <input {...control} />}</FormField>,
    },
    {
      name: "Group",
      Demo: () => (
        <FieldGroup legend="Quiet hours" direction="row">
          <FormField label="From" width="sm">
            {field}
          </FormField>
          <FormField label="To" width="sm">
            {field}
          </FormField>
        </FieldGroup>
      ),
    },
  ],
} satisfies GalleryPage;
