import { useState } from "react";
import { flushSync } from "react-dom";
import {
  Combobox,
  NumberField,
  PergolaProvider,
  SearchField,
  Select,
  SignInScreen,
  Switch,
  TextField,
  ThemeSwitch,
} from "../../../index";

const options = ["Oak", "Beech", "Birch"].map((label) => ({ value: label.toLowerCase(), label }));

/** What the app holds, and what it has been told, for a test to read. */
export interface Told {
  held: Record<string, unknown>;
  sent: unknown[];
  /** Each time that a number's text changed. */
  heard: string[];
  /** Turns "Code" into a password and back, as an app's own Show button does. */
  turn?: () => void;
}

function Fields({ told }: { told: Told }) {
  const [name, setName] = useState("given");
  const [secret, setSecret] = useState("");
  const [size, setSize] = useState("12");
  const [saved, setSaved] = useState("5");
  const [query, setQuery] = useState("");
  const [slow, setSlow] = useState("");
  const [tree, setTree] = useState<string | null>("oak");
  const [near, setNear] = useState<string | null>(null);
  const [free, setFree] = useState("");
  const [isOn, setOn] = useState(false);
  const [code, setCode] = useState("abcdef");
  const [isHidden, setHidden] = useState(false);
  told.turn = () => flushSync(() => setHidden(!isHidden));
  told.held = { name, secret, size, saved, query, slow, tree, near, free, isOn, code };
  return (
    <SignInScreen
      brand="Lookout"
      title="Sign in"
      onSubmit={async () => {
        told.sent.push({ name, secret });
      }}
      fields={
        <>
          <TextField aria-label="Name" value={name} onValueChange={setName} />
          <TextField aria-label="Upper" value="" onValueChange={() => {}} />
          <TextField aria-label="Token" type="password" value={secret} onValueChange={setSecret} />
          <TextField
            aria-label="Code"
            type={isHidden ? "password" : "text"}
            value={code}
            onValueChange={setCode}
          />
          <NumberField
            label="Size"
            value={size}
            onValueChange={(text) => {
              told.heard.push(text);
              setSize(text);
            }}
          />
          <NumberField
            label="Saved"
            value={saved}
            onValueChange={(text) => {
              told.heard.push(text);
              setSaved(text);
            }}
            onCommit={(number) => told.sent.push(number)}
          />
          <SearchField label="Search" value={query} onChange={setQuery} />
          <SearchField label="Slow search" value={slow} onChange={setSlow} settle={50} />
          <Select label="Tree" value={tree} onChange={setTree} options={options} />
          <Combobox
            label="Near"
            trigger="input"
            value={near}
            onChange={setNear}
            options={options}
          />
          <Combobox label="Free" mode="free" value={free} onChange={setFree} options={options} />
          <Switch label="On" checked={isOn} onChange={setOn} />
          <ThemeSwitch look="labels" />
        </>
      }
    />
  );
}

export const fields = (told: Told) => (
  <PergolaProvider theme={{ storageKey: "fields.theme" }}>
    <Fields told={told} />
  </PergolaProvider>
);
