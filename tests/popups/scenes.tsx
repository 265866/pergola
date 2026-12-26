import { createRef, type ReactElement, StrictMode, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  Combobox,
  type ComboboxOption,
  ConfirmDialog,
  ConfirmHost,
  confirm,
  Dialog,
  FormField,
  Menu,
  type MenuEntry,
  NumberField,
  PergolaProvider,
  Select,
  type SelectOption,
} from "../../index";

/** Small pages in which something changes at a bad moment. `lab.change()` brings the change about. */
type Log = (text: string) => void;
/** `turn` counts the changes, for what changes and then changes back. */
type Scene = (props: { log: Log; changed: boolean; turn: number }) => ReactElement;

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

/** The menu stays, and what it offers second becomes something else. */
const Offers =
  (...later: { id: string; label: string }[]): Scene =>
  ({ log, changed }) => (
    <Menu
      label="Actions"
      trigger="button"
      items={(changed ? later : [OPEN, RETRY]).map(({ id, label }) => ({
        id,
        label,
        onSelect: () => log(label),
      }))}
    />
  );
const OPEN = { id: "open", label: "Open" };
const RETRY = { id: "retry", label: "Retry" };

const icon = (id: string) => <svg aria-hidden="true" width="14" height="14" data-icon={id} />;

/**
 * What can change about an item while the pointer rests on it with the button down. Each gives what is
 * around "Delete" and about it, before a change and after. In `freed`, it could not be chosen before.
 */
const HELD: Record<string, (turn: number) => Partial<Extract<MenuEntry, { onSelect?: unknown }>>> =
  {
    "busy-freed": (turn) => ({ busy: turn === 0 }),
    "blocked-freed": (turn) => ({ disabledReason: turn === 0 ? "In use" : undefined }),
    "busy-between": (turn) => ({ busy: turn === 1 }),
    "blocked-between": (turn) => ({ disabledReason: turn === 1 ? "In use" : undefined }),
    "label-between": (turn) => ({ label: turn === 1 ? "Keep" : "Delete" }),
    danger: (turn) => ({ danger: turn > 0 }),
    icon: (turn) => ({ icon: icon(`${turn}`) }),
    href: (turn) => ({ href: `#${turn}` }),
    "link-made": (turn) => ({ href: turn ? "#1" : undefined }),
    download: (turn) => ({ href: "#1", download: `${turn}` }),
    external: (turn) => ({ href: "#1", external: turn > 0 }),
  };

const AROUND: Record<string, (turn: number) => { label?: string; before: MenuEntry[] }> = {
  heading: (turn) => ({
    before: [{ kind: "heading", id: "item", label: turn ? "Item B" : "Item A" }],
  }),
  note: (turn) => ({
    before: [{ kind: "note", id: "item", content: turn ? "Item B" : "Item A" }],
  }),
  neighbor: (turn) => ({ before: [{ id: "rename", label: turn ? "Rename B" : "Rename A" }] }),
  name: (turn) => ({ label: turn ? "Item B" : "Item A", before: [] }),
};

function heldMenu(name: string): Scene {
  return ({ log, turn }) => {
    const { label = "Actions", before = [] } = AROUND[name]?.(turn) ?? {};
    const items: MenuEntry[] = [
      { id: "other", label: "Open" },
      ...before,
      { id: "delete", label: "Delete", onSelect: () => log("Delete"), ...HELD[name]?.(turn) },
    ];
    return <Menu label={label} trigger={<button type="button">Actions</button>} items={items} />;
  };
}

const PICKS: Record<string, (turn: number) => Partial<SelectOption>> = {
  freed: (turn) => ({ disabledReason: turn === 0 ? "In use" : undefined }),
  content: (turn) => ({ content: turn ? "Delete all" : "Delete" }),
  group: (turn) => ({ group: turn ? "Item B" : "Item A" }),
  field: () => ({}),
};

const heldPick =
  (part: "select" | "combo", name: string): Scene =>
  ({ log, turn }) => {
    const options = [
      { value: "open", label: "Open" },
      { value: "delete", label: "Delete", ...PICKS[name]?.(turn) },
    ];
    const own = { value: null, options, onChange: log };
    return (
      <FormField label={name === "field" && turn ? "For item B" : "For item A"}>
        {part === "select" ? (
          <Select native="never" {...own} />
        ) : (
          <Combobox searchFrom={0} {...own} />
        )}
      </FormField>
    );
  };

type Kind = "dialog" | "question" | "menu";

/** Two things that are open from the start, side by side. */
function Pair({
  kinds,
  log,
  closes,
}: {
  kinds: readonly [Kind, Kind];
  log: Log;
  closes?: boolean;
}) {
  const [open, setOpen] = useState<readonly string[]>(["1", "2"]);
  const leave = (which: string) => {
    log(which);
    setOpen((now) => now.filter((one) => one !== which));
  };
  const parts = kinds.map((kind, index) => {
    const which = `${index + 1}`;
    if (kind === "menu") {
      const items = [{ id: "one", label: "One", onSelect: () => log("One") }];
      return <Menu key={which} label="Actions" trigger="button" defaultOpen items={items} />;
    }
    const isOpen = open.includes(which) && !(closes && index === 0);
    if (kind === "question") {
      return (
        <ConfirmDialog
          key={which}
          title={`Question ${which}`}
          action="Go on"
          open={isOpen}
          onResult={() => leave(which)}
        />
      );
    }
    return (
      <Dialog key={which} title={`Dialog ${which}`} open={isOpen} onClose={() => leave(which)}>
        <button type="button">In {which}</button>
      </Dialog>
    );
  });
  return <>{parts}</>;
}

const FEW = words("One", "Two", "Three");

const regrouped = (changed: boolean) =>
  [
    { value: "p", label: "Paris", group: "First" },
    { value: "a", label: "Parade", group: changed ? "First" : "Second" },
    { value: "k", label: "Park", group: "First" },
  ] satisfies ComboboxOption[];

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
  // One option goes to another group. Values, labels and order stay.
  regrouped: ({ log, changed }) => (
    <Combobox
      trigger="input"
      label="Search"
      value={null}
      onChange={log}
      options={regrouped(changed)}
    />
  ),
  "regrouped-select": ({ log, changed }) => (
    <Select label="Fruit" native="never" value={null} onChange={log} options={regrouped(changed)} />
  ),
  "held-replaced": Offers(OPEN, { id: "delete", label: "Delete" }),
  "held-renamed": Offers(OPEN, { id: "retry", label: "Delete" }),
  "held-moved": Offers(RETRY, OPEN),
  "held-redrawn": Offers(OPEN, RETRY),
  "two-dialogs": ({ log }) => <Pair kinds={["dialog", "dialog"]} log={log} />,
  "lower-closes": ({ log, changed }) => (
    <Pair kinds={["dialog", "dialog"]} log={log} closes={changed} />
  ),
  "dialog-question": ({ log }) => <Pair kinds={["dialog", "question"]} log={log} />,
  "menu-question": ({ log }) => <Pair kinds={["menu", "question"]} log={log} />,
  "question-menu": ({ log }) => <Pair kinds={["question", "menu"]} log={log} />,
  "menu-in-dialog": ({ log, changed }) => {
    // An app may well make a new ref each time.
    const first = createRef<HTMLInputElement>();
    return (
      <Dialog title="Outer" open onClose={() => log("outer")} initialFocus={first}>
        <input aria-label="First" ref={first} data-drawn={changed} />
        <Menu
          label="Actions"
          trigger="button"
          items={FEW.map((one) => ({ id: one.value, ...one }))}
        />
      </Dialog>
    );
  },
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
const TWENTY = words(...Array.from({ length: 20 }, (_, index) => `Fruit ${index}`));
const picks = { label: "Fruit", value: null };
scenes["long-button"] = ({ log }) => <Combobox {...picks} options={TWENTY} onChange={log} />;
scenes["long-input"] = ({ log }) => (
  <Combobox {...picks} trigger="input" options={TWENTY} onChange={log} />
);
scenes["long-select"] = ({ log }) => (
  <Select {...picks} native="never" options={TWENTY} onChange={log} />
);
scenes["long-menu"] = ({ log }) => (
  <Menu
    label="Actions"
    trigger="button"
    items={TWENTY.map(({ label }) => ({ id: label, label, onSelect: () => log(label) }))}
  />
);
scenes["short-list"] = ({ log }) => <Combobox {...picks} options={FEW} onChange={log} />;
for (const name of [...Object.keys(HELD), ...Object.keys(AROUND), "same"]) {
  scenes[`held-menu-${name}`] = heldMenu(name);
}
for (const name of Object.keys(PICKS)) {
  scenes[`held-select-${name}`] = heldPick("select", name);
  scenes[`held-combo-${name}`] = heldPick("combo", name);
}
/** An item that comes where the pointer already rests, on a note. */
scenes["held-menu-arrives"] = ({ log, changed }) => (
  <Menu
    label="Actions"
    trigger="button"
    items={
      changed
        ? [{ id: "delete", label: "Delete", onSelect: () => log("Delete") }]
        : [
            { kind: "note", id: "note", content: "Signed in" },
            { id: "open", label: "Open" },
          ]
    }
  />
);
scenes["held-menu-choice"] = ({ log, turn }) => (
  <Menu
    label="Actions"
    trigger="button"
    items={[
      {
        kind: "choice",
        id: "sort",
        label: "Sort",
        value: turn ? "Delete" : "Open",
        onChange: log,
        options: words("Open", "Delete"),
      },
    ]}
  />
);

function Stage({ name }: { name: string }) {
  const [turn, setTurn] = useState(0);
  const results = useRef<string[]>([]);
  const [log] = useState<Log>(() => (text: string) => {
    results.current.push(text);
  });
  useEffect(() => {
    Object.assign(window, {
      lab: {
        change: () => flushSync(() => setTurn((before) => before + 1)),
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
        <Shown log={log} changed={turn > 0} turn={turn} />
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
