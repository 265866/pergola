import { StrictMode, useEffect, useRef, useState } from "react";
import {
  Combobox,
  ConfirmDialog,
  ConfirmHost,
  confirm,
  Dialog,
  Menu,
  PergolaProvider,
  Select,
  ToastHost,
  toast,
} from "../../index";

const labels = ["Apricot", "Blocked", "Apple", "Éclair", "École", "Pear"];
const choices = labels.map((label, index) => ({
  label,
  value: String(index),
  disabledReason: index === 1 ? "Out of stock" : undefined,
}));

export type Change = "remove" | "rebuild" | "disable" | "busy" | "unmount" | "move" | "retry";
type Tone = "info" | "danger" | "warning";
declare global {
  interface Window {
    lab: {
      change(action: Change): void;
      notify(tone: Tone): void;
      results: string[];
      ticks: number;
    };
  }
}

function Example({ query }: { query: URLSearchParams }) {
  const [open, setOpen] = useState(query.has("start"));
  const [next, setNext] = useState(false);
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [opener, setOpener] = useState("original");
  const [mounted, setMounted] = useState(true);
  const [moved, setMoved] = useState(false);
  const [ticks, setTicks] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const fail = useRef<(() => void) | null>(null);
  const results = useRef<string[]>([]);
  const log = (s: string) => {
    results.current.push(s);
  };
  function notify(tone: Tone) {
    toast({
      tone,
      title: tone === "danger" ? "Save failed" : tone === "warning" ? "Check quantity" : "Saved",
      action: query.has("plain")
        ? undefined
        : { id: "undo", label: "Undo", onSelect: () => log("undo") },
    });
  }
  useEffect(() => {
    if (!query.has("refresh")) return;
    const id = setInterval(() => setTicks((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [query]);
  useEffect(() => {
    window.lab = {
      notify,
      results: results.current,
      ticks,
      change(action) {
        switch (action) {
          case "unmount":
            setMounted(false);
            break;
          case "move":
            setMoved(true);
            break;
          case "busy":
            setBusy(true);
            break;
          case "retry":
            fail.current?.();
            break;
          default:
            setOpener(action);
        }
      },
    };
  });

  const options = query.has("long")
    ? [
        ...choices.map(({ label, value }) => ({ label, value })),
        ...Array.from({ length: 150 }, (_, i) => ({ value: String(i + 6), label: `Fruit ${i}` })),
      ]
    : choices;
  function menu() {
    return (
      <Menu
        label="Actions"
        trigger="button"
        items={[
          ...options.map((item) => ({ ...item, id: item.value, onSelect: () => log(item.label) })),
          { kind: "separator", id: "sep" },
          {
            id: "edit",
            label: "Edit record",
            onSelect: () => {
              log(`from ${document.activeElement?.textContent?.trim()}`);
              setOpen(true);
            },
          },
        ]}
      />
    );
  }
  const [selected, setSelected] = useState<string | null>("0");
  const [picked, setPicked] = useState<string | null>(query.has("chosen") ? "0" : null);
  const [text, setText] = useState("");
  const select = (
    <Select
      label="Fruit"
      options={options}
      value={selected}
      disabled={query.has("blocked")}
      native={query.has("native") ? "touch" : "never"}
      onChange={(v) => {
        setSelected(v);
        log(`select ${v}`);
      }}
    />
  );
  const combo = (
    <Combobox
      trigger={query.has("picker") ? "button" : "input"}
      searchFrom={0}
      label="Search"
      value={picked}
      options={options}
      disabled={query.has("blocked")}
      onChange={(v) => {
        setPicked(v);
        log(`pick ${v}`);
      }}
    />
  );
  const actions = {
    menu: menu(),
    select,
    combo,
    free: (
      <Combobox
        mode="free"
        label="Suggest"
        value={text}
        options={options}
        onChange={setText}
        onPick={(v) => log(`free ${v.value}`)}
      />
    ),
    dialog:
      opener === "remove" ? null : (
        <button
          key={opener === "rebuild" ? "new" : "old"}
          id={query.has("byname") ? undefined : "edit"}
          disabled={opener === "disable"}
          type="button"
          onClick={() => setOpen(true)}
        >
          Open editor
        </button>
      ),
    confirm: (
      <button type="button" onClick={() => setAsk(true)}>
        Remove record
      </button>
    ),
    toast: (
      <button type="button" onClick={() => notify("danger")}>
        Notify
      </button>
    ),
  };
  const buttons = Object.entries(actions)
    .filter(([name]) => !query.has("part") || name === query.get("part"))
    .map(([name, element]) => <div key={name}>{element}</div>);
  const content = mounted && (
    <>
      <div className="buttons">{buttons}</div>
      <Dialog
        title="Editor"
        description="Change the fruit"
        open={open}
        busy={busy}
        initialFocus={query.has("initial") ? input : undefined}
        closeOnOutside={query.has("outside")}
        onClose={(reason) => {
          log(reason);
          if (!query.has("hold")) setOpen(false);
        }}
        footer={
          <button type="button" onClick={() => setOpen(false)}>
            Done
          </button>
        }
      >
        <input aria-label="Comment" ref={input} />
        {select}
        {combo}
        <button type="button" onClick={() => setAsk(true)}>
          Remove
        </button>
        <button type="button" onClick={() => setNext(true)}>
          More
        </button>
        {query.has("scroll") &&
          Array.from({ length: 60 }, (_, i) => String(i)).map((n) => <p key={n}>Row {n}</p>)}
        <Dialog title="Details" open={next} onClose={() => setNext(false)}>
          <button type="button" onClick={() => setNext(false)}>
            Back
          </button>
        </Dialog>
      </Dialog>
      <ConfirmDialog
        title="Remove fruit?"
        body="This erases the record."
        action="Erase"
        tone="danger"
        open={ask}
        onResult={(v) => {
          log(String(v));
          setAsk(false);
        }}
        onConfirm={
          query.has("wait")
            ? async () => {
                if (fail.current) return;
                await new Promise<void>((_, reject) => {
                  fail.current = () => reject(new Error("Try again"));
                });
              }
            : undefined
        }
      />
      {query.has("promise") && (
        <button
          type="button"
          onClick={() => {
            for (const title of ["First", "Last"])
              void confirm({ title, action: "Accept" }).then((v) => log(`${title} ${v}`));
          }}
        >
          Ask twice
        </button>
      )}
      <ConfirmHost />
      <ToastHost />
    </>
  );
  return (
    <main tabIndex={-1} id="pg-main">
      <button id="outside" type="button" onClick={() => log("background")}>
        Outside
      </button>
      <div
        id="anchor"
        className={[query.get("edge"), moved ? "moved" : "", query.has("row") ? "row" : ""].join(
          " ",
        )}
      >
        {query.has("row") ? (
          <table>
            <tbody>
              <tr>
                <td>{content}</td>
              </tr>
              <tr>
                <td>Next row</td>
              </tr>
            </tbody>
          </table>
        ) : (
          content
        )}
      </div>
      <button type="button" id="after">
        After
      </button>
    </main>
  );
}

export function app(search: string) {
  return (
    <StrictMode>
      <PergolaProvider>
        <Example query={new URLSearchParams(search)} />
      </PergolaProvider>
    </StrictMode>
  );
}
