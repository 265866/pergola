import { type ReactElement, StrictMode, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  Combobox,
  type ComboboxOption,
  ConfirmHost,
  confirm,
  Dialog,
  Menu,
  NumberField,
  PergolaProvider,
  Select,
} from "../../index";

/** Small pages in which something changes at a bad moment. `lab.change()` brings the change about. */
type Log = (text: string) => void;
type Scene = (props: { log: Log; changed: boolean }) => ReactElement;

const words = (...labels: string[]) => labels.map((label) => ({ value: label, label }));

/** The menu that is pressed goes, and something else with an item takes its place. */
const Replaced =
  (other: (log: Log) => ReactElement): Scene =>
  ({ log, changed }) =>
    changed ? (
      <section>{other(log)}</section>
    ) : (
      <Menu
        label="Actions"
        trigger="button"
        items={["One", "Two", "Three"].map((id) => ({ id, label: id, onSelect: () => log(id) }))}
      />
    );

const FEW = words("One", "Two", "Three");

const scenes: Record<string, Scene> = {
  "other-menu": Replaced((log) => (
    <Menu
      label="Others"
      trigger="button"
      defaultOpen
      items={[{ id: "delete", label: "Delete", danger: true, onSelect: () => log("deleted") }]}
    />
  )),
  "other-item": Replaced((log) => (
    // biome-ignore lint/a11y/useKeyWithClickEvents: stands in for something of the app's own.
    <div role="menuitem" tabIndex={-1} onClick={() => log("deleted")}>
      Delete
    </div>
  )),
  "menu-link-busy": ({ changed }) => (
    <Menu
      label="Actions"
      trigger="button"
      items={[
        { id: "copy", label: "Copy" },
        { id: "open", label: "Open", href: "#open", busy: changed },
        { id: "last", label: "Last" },
      ]}
    />
  ),
  "menu-items": ({ log, changed }) => (
    <Menu
      label="Actions"
      trigger="button"
      items={(changed ? FEW.slice(0, 2) : FEW).map(({ label }) => ({
        id: label,
        label,
        onSelect: () => log(label),
      }))}
    />
  ),
  "select-items": ({ log, changed }) => (
    <Select
      label="Fruit"
      native="never"
      value={null}
      onChange={log}
      options={changed ? FEW.slice(0, 2) : FEW}
    />
  ),
  grouped: ({ log }) => (
    <Combobox
      trigger="input"
      label="Search"
      value={null}
      onChange={log}
      options={["Alpha", "Beta", "Gamma", "Delta"].map((label, index) => ({
        value: ["0", "1", "2", "popup"][index] ?? "",
        label,
        group: index < 2 ? "First" : "Second",
      }))}
    />
  ),
  // The server answers with other options, as many as before.
  "server-search": ({ log, changed }) => (
    <Combobox
      trigger="input"
      label="Search"
      value={null}
      onChange={log}
      filter={() => true}
      options={changed ? words("Paris", "Parma", "Pardubice") : words("Parting", "Parade", "Park")}
    />
  ),
  // Two of them stay, and the one that is lit has moved.
  "server-moves": ({ log, changed }) => (
    <Combobox
      trigger="input"
      label="Search"
      value={null}
      onChange={log}
      filter={() => true}
      options={changed ? words("Pardubice", "Park", "Parade") : words("Parting", "Parade", "Park")}
    />
  ),
  nested: function Nested({ log }) {
    const [outer, setOuter] = useState(true);
    const [inner, setInner] = useState(true);
    return (
      <Dialog
        title="Outer"
        open={outer}
        onClose={() => {
          log("outer");
          setOuter(false);
        }}
      >
        <button type="button">In outer</button>
        <Dialog
          title="Inner"
          open={inner}
          onClose={() => {
            log("inner");
            setInner(false);
          }}
        >
          <button type="button">In inner</button>
        </Dialog>
      </Dialog>
    );
  },
  "list-in-dialog": function ListInDialog({ log }) {
    const [open, setOpen] = useState(true);
    return (
      <Dialog
        title="Outer"
        open={open}
        onClose={() => {
          log("outer");
          setOpen(false);
        }}
      >
        <Combobox
          label="Search"
          defaultOpen
          value={null}
          onChange={log}
          options={FEW}
          searchFrom={0}
        />
      </Dialog>
    );
  },
  "ask-over-menu": ({ log, changed }) => {
    useEffect(() => {
      if (changed) void confirm({ title: "Go on?", action: "Go on" }).then((yes) => log(`${yes}`));
    }, [changed, log]);
    return (
      <>
        <Menu label="Actions" trigger="button" items={[{ id: "one", label: "One" }]} />
        <ConfirmHost />
      </>
    );
  },
  "disabled-free": function DisabledFree({ log, changed }) {
    const [text, setText] = useState("");
    return (
      <Combobox
        mode="free"
        label="Suggest"
        value={text}
        disabled={changed}
        onChange={(next) => {
          setText(next);
          log(next);
        }}
        options={FEW}
      />
    );
  },
  "disabled-number": function DisabledNumber({ log, changed }) {
    const [value, setValue] = useState("10");
    return (
      <NumberField
        label="Copies"
        value={value}
        savedValue="10"
        disabled={changed}
        onValueChange={setValue}
        onCommit={(number) => log(`${number}`)}
      />
    );
  },
};

const OPTIONS: readonly ComboboxOption[] = [
  { value: "a", label: "A" },
  { value: "b", label: "B" },
];

/** What a form sends for each way a Select can be drawn. */
function Forms() {
  const cases = [
    ["enabled", {}, undefined],
    ["disabled", { disabled: true }, undefined],
    ["blocked", {}, "Out of stock"],
  ] as const;
  return (
    <>
      {cases.flatMap(([name, props, reason]) =>
        (["always", "never"] as const).map((native) => (
          <form key={`${name}-${native}`} id={`${name}-${native}`}>
            <Select
              label={`${name} ${native}`}
              name="mode"
              native={native}
              value="a"
              onChange={() => {}}
              options={OPTIONS.map((one) => ({
                ...one,
                disabledReason: one.value === "a" ? reason : undefined,
              }))}
              {...props}
            />
          </form>
        )),
      )}
    </>
  );
}
scenes.forms = Forms;

function Stage({ name }: { name: string }) {
  const [changed, setChanged] = useState(false);
  const results = useRef<string[]>([]);
  const [log] = useState<Log>(() => (text: string) => {
    results.current.push(text);
  });
  useEffect(() => {
    Object.assign(window, {
      lab: {
        change: () => flushSync(() => setChanged(true)),
        notify: () => {},
        results: results.current,
        ticks: 0,
      },
    });
  }, []);
  const Shown = scenes[name];
  if (!Shown) throw new Error(`No scene named ${name}`);
  return (
    <main tabIndex={-1} id="pg-main">
      <div id="anchor">
        <Shown log={log} changed={changed} />
      </div>
    </main>
  );
}

export const scene = (name: string) => (
  <StrictMode>
    <PergolaProvider>
      <Stage name={name} />
    </PergolaProvider>
  </StrictMode>
);
