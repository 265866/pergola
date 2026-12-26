import {
  AppShell,
  Button,
  createPollCache,
  IconButton,
  type IconButtonProps,
  LinkButton,
  type LinkProps,
  type NavItem,
  Page,
  PergolaProvider,
  RightRail,
  Section,
  UpdatedAgo,
  type UpdatedAgoProps,
  usePoll,
  useTheme,
} from "pergola";
import { formatBytes } from "pergola/format";
import { drawPage } from "pergola/page";
import { readChanges, shareTabs, useWatched } from "pergola/poll";
import { answerPolls } from "pergola/poll-server";
import { checkTheme } from "pergola/theme-check";
import { themeScript } from "pergola/theme-script";
import type { ComponentProps, ComponentType, MouseEvent, ReactElement } from "react";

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

/** A handler of a link gets the anchor, or the button while it cannot be followed. Without one it gets the button. */
const press = (event: MouseEvent<HTMLButtonElement>) => event.currentTarget.checkValidity();
const shared: IconButtonProps = { label: "A", icon: null, href: "/a", onClick: press };
export const handlers = [
  <IconButton key="1" label="A" icon={null} onClick={(e) => e.currentTarget.checkValidity()} />,
  <IconButton key="2" label="A" icon={null} href="/a" onClick={(e) => e.currentTarget.focus()} />,
  <IconButton
    key="3"
    label="A"
    icon={null}
    href="/a"
    // @ts-expect-error: an anchor cannot be checked.
    onClick={(e) => e.currentTarget.checkValidity()}
  />,
  <IconButton
    key="4"
    label="A"
    icon={null}
    href="/a"
    onClick={({ currentTarget: box }) => box instanceof HTMLButtonElement && box.checkValidity()}
  />,
  // What compiled in 0.1.1 still does: a handler that says itself that it is for a button, and props passed on.
  <IconButton key="5" label="A" icon={null} href="/a" onClick={press} />,
  <IconButton key="6" {...shared} />,
];
export function Either({ href }: { href?: string }) {
  return <IconButton label="A" icon={null} href={href} onClick={(e) => e.currentTarget.focus()} />;
}
export interface OwnProps extends IconButtonProps {
  own: string;
}
export const Own = ({ own, ...rest }: OwnProps) => <IconButton {...rest} title={own} />;
export const asPart: ComponentType<IconButtonProps> = IconButton;
export const ofPart: ComponentProps<typeof IconButton> = { label: "A", icon: null, href: "/a" };

/** Parts are functions that return an element, also where the library draws them only when they change. */
export const time: (props: UpdatedAgoProps) => ReactElement = UpdatedAgo;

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
