import { type FormEvent, useState } from "react";
import {
  Button,
  DataTable,
  IconBox,
  IconButton,
  IconDatabase,
  IconPencil,
  IconTrash,
  Section,
  StatusLabel,
  Switch,
  type TableColumn,
  type TableSort,
  TextField,
  type Tone,
} from "../../index";

interface Watched {
  name: string;
  kind: "repository" | "model";
  status: "up" | "failing" | "gone";
  note: string;
  releases: boolean | null;
}

/** Invented. None of these exist. */
const WATCHED: readonly Watched[] = [
  {
    name: "example/emulator",
    kind: "repository",
    status: "gone",
    note: "Emulator for an invented console; its readme links firmware dumps",
    releases: true,
  },
  { name: "example/tools", kind: "repository", status: "up", note: "", releases: true },
  {
    name: "example/settings-with-a-deliberately-long-repository-name",
    kind: "repository",
    status: "up",
    note: "",
    releases: false,
  },
  {
    name: "sample/late-arrival",
    kind: "repository",
    status: "failing",
    note: "Added before its first copy worked",
    releases: true,
  },
  {
    name: "sample/tile-engine",
    kind: "repository",
    status: "up",
    note: "Small 2D engine we build on",
    releases: true,
  },
  { name: "example/tiny-chat", kind: "model", status: "up", note: "Demo model", releases: null },
  { name: "sample/speech-small", kind: "model", status: "failing", note: "", releases: null },
];

const STATUS: Record<Watched["status"], { tone: Tone; word: string; order: number }> = {
  gone: { tone: "danger", word: "Taken down", order: 0 },
  failing: { tone: "warning", word: "Failing", order: 1 },
  up: { tone: "ok", word: "Up", order: 2 },
};

function NoteForm({ item, onDone }: { item: Watched; onDone: (note: string | null) => void }) {
  const [note, setNote] = useState(item.note);
  const save = (event: FormEvent) => {
    event.preventDefault();
    onDone(note);
  };
  return (
    <form
      onSubmit={save}
      style={{ display: "flex", flexWrap: "wrap", gap: "4px 8px", alignItems: "center" }}
    >
      <span style={{ flex: "0 1 auto", fontWeight: 500 }}>{item.name}</span>
      <div style={{ flex: "1 1 240px" }}>
        <TextField
          size="sm"
          aria-label={`Note for ${item.name}`}
          value={note}
          onValueChange={setNote}
        />
      </div>
      <span style={{ display: "flex", gap: 8 }}>
        <Button size="sm" variant="primary" type="submit">
          Save
        </Button>
        <Button size="sm" variant="ghost" onClick={() => onDone(null)}>
          Cancel
        </Button>
      </span>
    </form>
  );
}

/** A list that is changed in place: notes, a switch, and removing with Undo. */
export function WatchList({
  editing = null,
  gone = [],
}: {
  editing?: string | null;
  gone?: readonly string[];
}) {
  const [items, setItems] = useState(WATCHED);
  const [edited, setEdited] = useState(editing);
  const [removed, setRemoved] = useState(gone);
  const [sort, setSort] = useState<TableSort | null>(null);
  const change = (name: string, next: Partial<Watched>) =>
    setItems((all) => all.map((item) => (item.name === name ? { ...item, ...next } : item)));

  const columns: readonly TableColumn<Watched>[] = [
    {
      id: "name",
      header: "Item",
      cell: ({ name }) => name,
      width: "2fr",
      card: { line: 1 },
      sort: "asc",
      sortValue: ({ name }) => name,
    },
    {
      id: "status",
      header: "Status",
      cell: ({ status }) => (
        <StatusLabel tone={STATUS[status].tone}>{STATUS[status].word}</StatusLabel>
      ),
      width: "110px",
      card: { line: 1, side: "end" },
      sort: "asc",
      sortValue: ({ status }) => STATUS[status].order,
    },
    {
      id: "note",
      header: "Note",
      cell: ({ note }) => note,
      kind: "muted",
      width: "3fr",
      priority: 2,
      card: { line: 2 },
    },
    {
      id: "releases",
      header: "Releases",
      cell: ({ name, releases }) =>
        releases === null ? null : (
          <Switch
            size="sm"
            hideLabel
            label={`Keep releases of ${name}`}
            checked={releases}
            onChange={(next) => change(name, { releases: next })}
          />
        ),
      width: "70px",
      card: { line: 3, label: true },
    },
    {
      id: "actions",
      header: "",
      name: "Actions",
      kind: "actions",
      width: "64px",
      cell: ({ name }) => (
        <>
          <IconButton
            size="sm"
            label={`Edit the note of ${name}`}
            icon={<IconPencil size={14} />}
            onClick={() => setEdited(name)}
          />
          <IconButton
            size="sm"
            label={`Remove ${name}`}
            icon={<IconTrash size={14} />}
            onClick={() => setRemoved((all) => [...all, name])}
          />
        </>
      ),
      card: { line: 3, side: "end" },
    },
  ];

  const group = (kind: Watched["kind"], title: string, Icon: typeof IconBox) => {
    const rows = items.filter((item) => item.kind === kind);
    return {
      id: kind,
      title: (
        <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
          <Icon size={14} />
          {title}
        </span>
      ),
      count: rows.length,
      rows,
    };
  };
  return (
    <Section
      title="Watch list"
      count={items.length}
      action={
        <Button
          size="sm"
          onClick={() => setItems((all) => all.map((item) => ({ ...item })).reverse())}
        >
          Refresh
        </Button>
      }
    >
      <DataTable
        label="Watch list"
        columns={columns}
        groups={[
          group("repository", "Repositories", IconBox),
          group("model", "Models", IconDatabase),
        ]}
        rowKey={({ name }) => name}
        rowState={(item) => ({
          href: `#/items/${item.name}`,
          muted: item.status === "gone",
          below:
            item.status === "gone"
              ? "Your copy from this morning is safe. New changes cannot be saved."
              : undefined,
          editor:
            edited === item.name ? (
              <NoteForm
                item={item}
                onDone={(note) => {
                  if (note !== null) change(item.name, { note });
                  setEdited(null);
                }}
              />
            ) : undefined,
          removed: removed.includes(item.name)
            ? {
                text: `Removed ${item.name}`,
                onUndo: () => setRemoved((all) => all.filter((name) => name !== item.name)),
              }
            : undefined,
        })}
        sort={sort}
        onSortChange={setSort}
      />
    </Section>
  );
}
