import { useState } from "react";
import { TextField, type TextFieldProps } from "../../index";
import type { GalleryPage } from "../types";

function Field({ start = "", ...rest }: { start?: string } & Partial<TextFieldProps>) {
  const [value, setValue] = useState(start);
  return (
    <div className="g-column">
      <TextField aria-label="Name" value={value} onValueChange={setValue} {...rest} />
    </div>
  );
}

export default {
  part: "TextField",
  states: [
    { name: "Empty", Demo: () => <Field placeholder="example/tools" /> },
    { name: "Small", Demo: () => <Field size="sm" start="lookout" /> },
    { name: "Code", Demo: () => <Field mono start="it_01hq8z6y4f7m" /> },
    {
      name: "Password",
      Demo: () => (
        <Field
          type="password"
          autoComplete="current-password"
          aria-label="Password"
          reveal
          start="not a real secret"
        />
      ),
    },
    { name: "Before and after", Demo: () => <Field prefix="https://" suffix="/feed" /> },
    {
      name: "Suggestions from the browser",
      Demo: () => <Field suggestions={["example/tools", "example/emulator"]} />,
    },
    { name: "Wrong", Demo: () => <Field invalid start="two words" /> },
    { name: "Disabled", Demo: () => <Field disabled start="main" /> },
    { name: "Locked", Demo: () => <Field start="main" lockedReason="Set by the server." /> },
  ],
} satisfies GalleryPage;
