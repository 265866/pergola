import { useEffect, useState, useSyncExternalStore } from "react";
import {
  AppShell,
  IconBox,
  type NavItem,
  Page,
  RouteFocus,
  Skeleton,
  SkipLink,
  Tabs,
} from "../../index";
import type { GalleryPage } from "../types";

const watch = (listener: () => void) => {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
};

/** How long each page takes to have something to show. */
const WAIT: Readonly<Record<string, number>> = { "#/late": 400, "#/kept": 600 };

const NAV: readonly NavItem[] = [
  { label: "Start", href: "#/" },
  { label: "Late", href: "#/late" },
  { label: "Kept", href: "#/kept" },
  { label: "Field", href: "#/field" },
  { label: "Empty", href: "#/empty" },
  { label: "Tabs", href: "#/tabs/one", matches: ["#/tabs"] },
].map((item) => ({ ...item, icon: <IconBox /> }));

const filler = <div style={{ minHeight: 1500 }}>Long enough to scroll.</div>;

function View({ path }: { path: string }) {
  if (path === "#/empty") return <p className="g-text">A page without a heading.</p>;
  if (path === "#/field") {
    return (
      <Page title="Field">
        {/* biome-ignore lint/a11y/noAutofocus: shows that such a field keeps its focus. */}
        <input aria-label="Name" autoFocus />
      </Page>
    );
  }
  if (path.startsWith("#/tabs")) {
    return (
      <Page
        title="Tabs"
        tabs={
          <Tabs
            label="Pages"
            current={path}
            tabs={["one", "two"].map((id) => ({
              id: `#/tabs/${id}`,
              label: `Tab ${id}`,
              href: `#/tabs/${id}`,
            }))}
          />
        }
      >
        {filler}
      </Page>
    );
  }
  const title = NAV.find((item) => item.href === path)?.label ?? "Start";
  return <Page title={title}>{filler}</Page>;
}

/** A small app whose pages arrive in every way a real one's do. */
function Pages() {
  const path = useSyncExternalStore(
    watch,
    () => location.hash || "#/",
    () => "#/",
  );
  const [loaded, setLoaded] = useState(path);
  const wait = WAIT[path] ?? 0;
  useEffect(() => {
    const timer = setTimeout(() => setLoaded(path), wait);
    return () => clearTimeout(timer);
  }, [path, wait]);
  const waits = wait > 0 && loaded !== path;
  return (
    <AppShell
      brand="Lookout"
      nav={NAV}
      currentPath={path}
      overlays={<RouteFocus path={path} />}
      themeSwitch={false}
    >
      {waits && path === "#/late" ? (
        <Skeleton lines={4} />
      ) : (
        <View path={waits ? loaded : path} key={waits ? loaded : path.replace(/(tabs).*/, "$1")} />
      )}
    </AppShell>
  );
}

export default {
  part: "SkipLink",
  states: [
    { name: "Press Tab to see the skip link", Demo: () => <SkipLink /> },
    { name: "Moving between pages", solo: true, Demo: Pages },
  ],
} satisfies GalleryPage;
