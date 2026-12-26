import {
  AppShell,
  Button,
  createPollCache,
  IconButton,
  LinkButton,
  type LinkProps,
  type NavItem,
  Page,
  PergolaProvider,
  RightRail,
  Section,
  usePoll,
  useTheme,
} from "pergola";
import { formatBytes } from "pergola/format";
import { drawPage } from "pergola/page";
import { readChanges, shareTabs, useWatched } from "pergola/poll";
import { answerPolls } from "pergola/poll-server";
import { checkTheme } from "pergola/theme-check";
import { themeScript } from "pergola/theme-script";

/** What an app writes. It is only compiled, under each app's compiler settings. */
function AppLink({ scroll, href, ...rest }: LinkProps) {
  return <a href={href} data-scroll={scroll} {...rest} />;
}

const nav: NavItem[] = [
  { label: "Overview", href: "/" },
  { label: "Alerts", href: "/alerts", badge: { kind: "count", count: 2, label: "2 alerts" } },
];

/** A ref gets what is drawn, which is another element while the part cannot be used. */
export const refs = [
  // @ts-expect-error: a disabled one is a button and has no address.
  <LinkButton key="1" href="/a" ref={(link) => void link?.href.length} />,
  // @ts-expect-error: with an address it is an anchor and has no form.
  <IconButton key="2" href="/a" label="A" icon={null} ref={(box) => void box?.checkValidity()} />,
  <LinkButton key="3" href="/a" ref={(link) => link?.focus()} />,
];

export const script = themeScript({ storageKey: "app.theme" });
export const findings = checkTheme(":root { --pg-accent: #1f5fbf; }").ok;

const cache = createPollCache();
export const signOut = shareTabs(cache, "robin");
const read = readChanges<{ size: number }>((request) => fetch("/api/size", request));

export function Size() {
  const every = useWatched() ? 15_000 : 120_000;
  const { data } = usePoll({ key: "size", read, every, cache });
  return <p>{data?.size}</p>;
}

export const answer = answerPolls({ versions: 2 });
export const page = () => drawPage({ app: <Size />, title: "Size", css: "", scripts: ["/app.js"] });

export function App({ path, note }: { path: string; note?: string }) {
  const { mode } = useTheme();
  return (
    <PergolaProvider link={AppLink} formatText={(text) => text.toLowerCase()}>
      <AppShell brand="Lookout" nav={nav} currentPath={path}>
        <Page
          title="Overview"
          onRefresh={async () => {}}
          rail={<RightRail label="Details">{mode}</RightRail>}
        >
          <Section title="Items" caption={note} error={null}>
            <Button variant="primary" onClick={(event) => event.detail}>
              {formatBytes(12)}
            </Button>
          </Section>
        </Page>
      </AppShell>
    </PergolaProvider>
  );
}
