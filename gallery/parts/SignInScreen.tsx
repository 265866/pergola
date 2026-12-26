import { useState } from "react";
import {
  Button,
  CodeText,
  FormField,
  Link,
  SignInScreen,
  type SignInScreenProps,
  TextField,
} from "../../index";
import type { GalleryPage } from "../types";

function Token(props: Partial<SignInScreenProps>) {
  const [token, setToken] = useState("");
  return (
    <SignInScreen
      brand="Lookout"
      title="Sign in"
      onSubmit={async () => {
        throw new Error("That token is not valid.");
      }}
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
      {...props}
    />
  );
}

function Person() {
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  return (
    <SignInScreen
      brand="Lookout"
      title="Create the first user"
      action="Create user"
      onSubmit={() => new Promise(() => {})}
      notice={
        <>
          Nobody can sign in yet. Read the setup code with <CodeText>lookout setup-code</CodeText>{" "}
          on the server.
        </>
      }
      fields={
        <>
          <FormField label="User name">
            <TextField autoComplete="username" value={name} onValueChange={setName} />
          </FormField>
          <FormField label="Password">
            <TextField
              type="password"
              autoComplete="new-password"
              value={password}
              onValueChange={setPassword}
            />
          </FormField>
        </>
      }
      footer={
        <Link className="pg-button" data-variant="link" href="#docs">
          How to set it up
        </Link>
      }
    >
      This becomes the administrator.
    </SignInScreen>
  );
}

export default {
  part: "SignInScreen",
  states: [
    { name: "One token", solo: true, Demo: Token },
    {
      name: "An error",
      solo: true,
      Demo: () => <Token error="That token is not valid." />,
    },
    { name: "First user, with a notice and a footer", solo: true, Demo: Person },
    {
      name: "Waiting",
      solo: true,
      Demo: () => <SignInScreen brand="Lookout" title="One moment" waiting="Connecting" />,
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
    {
      name: "Try again",
      solo: true,
      Demo: () => (
        <SignInScreen
          brand="Lookout"
          title="No answer from the server"
          action="Try again"
          onSubmit={async () => {
            throw new Error("Still no answer.");
          }}
          footer={<Button variant="link">Use another address</Button>}
        >
          It may be starting. This page asks again every minute.
        </SignInScreen>
      ),
    },
  ],
} satisfies GalleryPage;
