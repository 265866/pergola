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
    { name: "Code", Demo: () => <Field mono start="it_01hq8z6y4f7m" /> },
    { name: "Password", Demo: () => <Field type="password" reveal start="not a real secret" /> },
    { name: "Before and after", Demo: () => <Field prefix="https://" suffix="/feed" /> },
    { name: "Wrong", Demo: () => <Field invalid start="two words" /> },
    { name: "Locked", Demo: () => <Field start="main" lockedReason="Set by the server." /> },
  ],
} satisfies GalleryPage;
