import { type ReactNode, useState } from "react";
import {
  Button,
  CodeText,
  DataTable,
  FilterBar,
  LineClamp,
  SearchField,
  Section,
  SegmentedControl,
  StatusLabel,
  type TableColumn,
  type TableSort,
  type Tone,
} from "../../index";

type Stage = "failed" | "blocked" | "waiting" | "active";

interface Account {
  id: string;
  name: string;
  stage: Stage;
  /** Hours from now. */
  next: number | null;
  error: { code: string; message: string } | null;
  key: string | null;
}

/** Invented. None of these exist. */
const ACCOUNTS: readonly Account[] = [
  {
    id: "acc-008",
    name: "Velvet Acorn",
    stage: "failed",
    next: null,
    error: { code: "invalid_grant", message: "The saved sign-in was rejected." },
    key: "7792…dfb4",
  },
  {
    id: "acc-006",
    name: "North Bramble",
    stage: "blocked",
    next: 0.3,
    error: {
      code: "transient_error",
      message:
        "The page did not show the form after 45 seconds. Its title was “Just a moment”, and the check reported https://status.example.test/a/very/long/path/without-any-spaces/7f3c9d21e8b04a6f9c1d2e3f4a5b6c7d. The next try starts from the beginning.",
    },
    key: "048f…fb9d",
  },
  {
    id: "acc-009",
    name: "Rusty Kettle",
    stage: "waiting",
    next: 269,
    error: null,
    key: null,
  },
  {
    id: "acc-001",
    name: "Mossy Lantern",
    stage: "active",
    next: null,
    error: null,
    key: "007a…ed01",
  },
  {
    id: "acc-002",
    name: "Copper Finch",
    stage: "active",
    next: null,
    error: null,
    key: "08b4…9380",
  },
  {
    id: "acc-003",
    name: "Quiet Harbor",
    stage: "active",
    next: null,
    error: null,
    key: "9d25…3c04",
  },
];

const STAGES: Record<Stage, { tone: Tone; word: string; order: number }> = {
  failed: { tone: "danger", word: "Sign-in failed", order: 0 },
  blocked: { tone: "danger", word: "Setup error", order: 1 },
  waiting: { tone: "warning", word: "Waiting 30 days", order: 2 },
  active: { tone: "ok", word: "Active", order: 3 },
};

const Lines = ({ first, second }: { first: ReactNode; second: ReactNode }) => (
  <div>
    <div>{first}</div>
    <div style={{ color: "var(--pg-text-muted)", fontSize: "var(--pg-fs-meta)" }}>{second}</div>
  </div>
);
const none = (word: string) => <span style={{ color: "var(--pg-text-faint)" }}>{word}</span>;

const COLUMNS: readonly TableColumn<Account>[] = [
  {
    id: "name",
    header: "Account",
    cell: ({ name, id }) => (
      <Lines first={<b style={{ fontWeight: 600 }}>{name}</b>} second={<CodeText>{id}</CodeText>} />
    ),
    wrap: true,
    width: "2fr",
    sort: "asc",
    sortValue: ({ name }) => name,
    card: { line: 1 },
  },
  {
    id: "stage",
    header: "Stage",
    cell: ({ stage }) => (
      <StatusLabel tone={STAGES[stage].tone} look="pill">
        {STAGES[stage].word}
      </StatusLabel>
    ),
    width: "126px",
    sort: "asc",
    sortValue: ({ stage }) => STAGES[stage].order,
    card: { line: 1, side: "end" },
  },
  {
    id: "next",
    header: "Next try (UTC)",
    cell: ({ next }) =>
      next === null ? (
        none("Not planned")
      ) : next < 1 ? (
        <Lines first="26 Dec, 16:00" second="in 18 min" />
      ) : (
        <Lines first="6 Jan, 20:42" second="in 11 d" />
      ),
    wrap: true,
    width: "112px",
    priority: 3,
    sort: "asc",
    sortValue: ({ next }) => next,
    card: { line: 2, label: true },
  },
  {
    id: "error",
    header: "Last error",
    cell: ({ error }) =>
      error ? (
        <>
          <CodeText>{error.code}</CodeText>
          <div style={{ color: "var(--pg-text-muted)" }}>
            <LineClamp lines={2}>{error.message}</LineClamp>
          </div>
        </>
      ) : (
        none("None")
      ),
    wrap: true,
    width: "4fr",
    sort: "asc",
    sortValue: ({ error }) => error?.code,
    card: { line: 3, label: true },
  },
  {
    id: "key",
    header: "Key",
    cell: ({ key }) => key ?? none("None"),
    kind: "code",
    width: "92px",
    priority: 3,
    card: { line: 4, label: true },
  },
  {
    id: "actions",
    header: "Actions",
    kind: "actions",
    width: "104px",
    cell: ({ stage }) =>
      stage === "active" ? (
        <Button size="sm">Replace key</Button>
      ) : (
        <Button size="sm">Try now</Button>
      ),
    card: { line: 5, side: "full" },
  },
];

const FILTERS = ["all", "failed", "blocked", "waiting", "active"] as const;

/** Rows of several lines, long errors, a button in each row, and filters that say how many. */
export function Accounts() {
  const [text, setText] = useState("");
  const [stage, setStage] = useState<(typeof FILTERS)[number]>("all");
  const [sort, setSort] = useState<TableSort | null>({ column: "stage", direction: "asc" });
  const found = ACCOUNTS.filter(({ name, id, error }) =>
    `${name} ${id} ${error?.code ?? ""}`.toLowerCase().includes(text.toLowerCase()),
  );
  const rows = found.filter((account) => stage === "all" || account.stage === stage);
  const filtered = text !== "" || stage !== "all";
  return (
    <Section title="Accounts" count={ACCOUNTS.length}>
      <FilterBar
        look="flush"
        label="Filter accounts"
        search={<SearchField label="Search accounts" value={text} onChange={setText} />}
        result={`${rows.length} of ${ACCOUNTS.length} accounts`}
        active={stage === "all" ? 0 : 1}
        onClear={() => setStage("all")}
      >
        <SegmentedControl
          label="Stage"
          overflow="scroll"
          value={stage}
          onChange={setStage}
          options={FILTERS.map((value) => ({
            value,
            label: value === "all" ? "All" : STAGES[value].word,
            count:
              value === "all" ? found.length : found.filter((one) => one.stage === value).length,
          }))}
        />
      </FilterBar>
      <DataTable
        label="Accounts"
        columns={COLUMNS}
        rows={rows}
        rowKey={({ id }) => id}
        sort={sort}
        onSortChange={setSort}
        cardsBelow={720}
        filtered={filtered}
      />
    </Section>
  );
}
