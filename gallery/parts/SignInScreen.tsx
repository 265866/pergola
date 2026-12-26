import { useState } from "react";
import { FormField, SignInScreen, TextField } from "../../index";
import type { GalleryPage } from "../types";

function Token() {
  const [token, setToken] = useState("");
  return (
    <SignInScreen
      brand="Lookout"
      title="Sign in"
      error="That token is not valid."
      onSubmit={async () => {}}
      fields={
        <FormField label="Admin token">
          <TextField
            type="password"
            reveal
            autoComplete="current-password"
            value={token}
            onValueChange={setToken}
          />
        </FormField>
      }
    />
  );
}

export default {
  part: "SignInScreen",
  states: [
    { name: "One token, with an error", solo: true, Demo: Token },
    {
      name: "Waiting",
      solo: true,
      Demo: () => <SignInScreen brand="Lookout" title="Lookout" waiting="Connecting" />,
    },
    {
      name: "Denied",
      solo: true,
      Demo: () => (
        <SignInScreen brand="Lookout" title="This device is not allowed">
          Ask an administrator to add it.
        </SignInScreen>
      ),
    },
  ],
} satisfies GalleryPage;
