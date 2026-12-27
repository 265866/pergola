import { useEffect } from "react";
import { Button, StatusLabel, useAppShell } from "../../index";
import { ExampleShell, LONG_NAV, PlainPage } from "../example/shell";
import type { GalleryPage } from "../types";

function OpenMenu() {
  const { setMenuOpen } = useAppShell();
  useEffect(() => {
    if (window.matchMedia("(max-width: 767.98px)").matches) setMenuOpen(true);
  }, [setMenuOpen]);
  return null;
}

export default {
  part: "AppShell",
  states: [
    {
      name: "Four links",
      solo: true,
      Demo: () => (
        <ExampleShell>
          <PlainPage />
        </ExampleShell>
      ),
    },
    {
      name: "Seven links, menu open on a phone",
      solo: true,
      Demo: () => (
        <ExampleShell nav={LONG_NAV}>
          <PlainPage />
          <OpenMenu />
        </ExampleShell>
      ),
    },
    {
      name: "Banner and phone status",
      solo: true,
      Demo: () => (
        <ExampleShell
          nav={LONG_NAV}
          phoneStatus={<Button size="sm">Paused</Button>}
          banner={
            <div className="pg-section-error">The server cannot be reached. Trying again.</div>
          }
        >
          <PlainPage />
        </ExampleShell>
      ),
    },
    {
      name: "A way back beside a status",
      solo: true,
      Demo: () => (
        <ExampleShell phoneStatus={<StatusLabel tone="ok">Host connected</StatusLabel>}>
          <PlainPage title="+1 (512) 555-0101" back={{ href: "#" }} onRefresh={undefined} />
        </ExampleShell>
      ),
    },
    {
      name: "Top bar",
      solo: true,
      Demo: () => (
        <ExampleShell layout="topbar" nav={LONG_NAV[0]?.items ?? []}>
          <PlainPage />
        </ExampleShell>
      ),
    },
  ],
} satisfies GalleryPage;
