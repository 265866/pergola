import {
  AppShell,
  Headline,
  IconBell,
  IconLayout,
  IconList,
  IconSettings,
  Page,
  PergolaProvider,
  Section,
  usePoll,
} from "pergola";
import { useEffect, useState } from "react";
import { hydrateRoot } from "react-dom/client";
import { AT, type Overview } from "./shared/data";
import { ItemTable } from "./shared/table";

/** What the harness calls, one step after the other. */
interface Start {
  begin(): void;
  /** The first answer, as the text a server would send. */
  answer(text: string): void;
  /** A second answer, which only the navigation shows. */
  badge(count: number): void;
}

declare global {
  interface Window {
    start: Start;
  }
}

const read = () =>
  new Promise<Overview>((resolve) => {
    window.start.answer = (text) => resolve(JSON.parse(text));
  });

const now = () => AT;
const THEME = { storageKey: "bench.theme", defaultChoice: "dark" } as const;

/** Written the way many apps are: the links are made anew each time, by the part that also has the data. */
export function App() {
  const poll = usePoll({ key: "overview", read, every: null });
  const [unseen, setUnseen] = useState(0);
  useEffect(() => {
    window.start.badge = setUnseen;
  }, []);
  const { data } = poll;
  const items = data?.items ?? [];
  return (
    <PergolaProvider now={now} locale="en-US" timeZone="UTC" theme={THEME}>
      <AppShell
        brand="Lookout"
        nav={[
          { label: "Overview", href: "/", icon: <IconLayout /> },
          {
            label: "Alerts",
            href: "/alerts",
            icon: <IconBell />,
            badge: { kind: "count", count: unseen, label: `${unseen} new`, tone: "danger" },
          },
          { label: "Watchlist", href: "/watchlist", icon: <IconList /> },
          { label: "Settings", href: "/settings", icon: <IconSettings /> },
        ]}
        currentPath="/"
        version="v0.3.0"
      >
        <Page
          title="Overview"
          updatedAt={poll.updatedAt}
          refreshing={poll.refreshing}
          onRefresh={poll.reload}
          headline={
            <Headline
              state={data ? "good" : "loading"}
              title={data ? "All up" : "Loading"}
              detail={`${items.length} items`}
            />
          }
        >
          <Section title="Watched items">
            <ItemTable items={items} loading={!data} />
          </Section>
        </Page>
      </AppShell>
    </PergolaProvider>
  );
}

if (typeof document !== "undefined") {
  const root = document.getElementById("root");
  window.start = {
    begin: () => {
      if (root) hydrateRoot(root, <App />);
    },
    answer: () => {},
    badge: () => {},
  };
}
