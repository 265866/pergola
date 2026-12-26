import {
  AppShell,
  Button,
  type LinkProps,
  type NavItem,
  Page,
  PergolaProvider,
  RightRail,
  Section,
  useTheme,
} from "pergola";
import { formatBytes } from "pergola/format";
import { themeScript } from "pergola/theme-script";

/** What an app writes. It is only compiled, under each app's compiler settings. */
function AppLink({ scroll, href, ...rest }: LinkProps) {
  return <a href={href} data-scroll={scroll} {...rest} />;
}

const nav: NavItem[] = [
  { label: "Overview", href: "/" },
  { label: "Alerts", href: "/alerts", badge: { kind: "count", count: 2, label: "2 alerts" } },
];

export const script = themeScript({ storageKey: "app.theme" });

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
