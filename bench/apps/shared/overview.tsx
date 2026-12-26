import {
  Button,
  Headline,
  type NeedsYouItem,
  NeedsYouList,
  Page,
  type Poll,
  RightRail,
  Section,
  StatTile,
  StatTiles,
  type TableSort,
} from "pergola";
import { useState } from "react";
import { AT, type Overview } from "./data";
import { ItemTable } from "./table";

const HOUR = 3_600_000;

const NEEDS: readonly NeedsYouItem[] = [
  {
    id: "gone",
    severity: "blocking",
    category: "Copies",
    since: AT - 8 * HOUR,
    title: "example/emulator was taken down",
    detail: "Your copy from this morning is safe. New changes can't be saved.",
    action: { label: "Review", href: "/items/emulator" },
  },
  {
    id: "failing",
    severity: "at-risk",
    category: "Checks",
    since: AT - 72 * HOUR,
    title: "sample/speech keeps failing",
    detail: "The last five checks got no answer.",
    action: { label: "Check again", shortLabel: "Check", run: async () => "It answered" },
  },
];

export type OverviewPoll = Pick<Poll<Overview>, "data" | "updatedAt" | "refreshing"> & {
  reload: () => unknown;
};

/** The page most dashboards open on: what is wrong, what needs a person, figures and a table. */
export function OverviewPage({ poll }: { poll: OverviewPoll }) {
  const [sort, setSort] = useState<TableSort | null>(null);
  const { data } = poll;
  const items = data?.items ?? [];
  const count = (status: string) => items.filter((item) => item.status === status).length;
  return (
    <Page
      title="Overview"
      updatedAt={poll.updatedAt}
      refreshing={poll.refreshing}
      onRefresh={poll.reload}
      headline={
        <Headline
          state={data ? "problem" : "loading"}
          title={data ? `${count("gone")} taken down, ${count("failing")} failing` : "Loading"}
          detail={`${items.length} items · next check in 42 min`}
          action={<Button variant="primary">Check now</Button>}
        />
      }
      rail={
        <RightRail label="Needs you">
          <NeedsYouList items={NEEDS} />
        </RightRail>
      }
    >
      <StatTiles label="Totals">
        <StatTile label="Items" value={items.length} loading={!data} />
        <StatTile label="Up" value={count("up")} loading={!data} />
        <StatTile label="Failing" value={count("failing")} tone="warning" loading={!data} />
        <StatTile label="Storage" value={data?.storage ?? null} unit="%" loading={!data} />
      </StatTiles>
      <Section title="Watched items" count={items.length}>
        <ItemTable items={items} loading={!data} sort={sort} onSortChange={setSort} />
      </Section>
    </Page>
  );
}
