import { IconChart, IconList } from "../../index";
import { ExampleShell, LONG_NAV, PlainPage } from "../example/shell";
import type { GalleryPage } from "../types";

export default {
  part: "PhoneNav",
  states: [
    {
      name: "Bottom bar",
      solo: true,
      Demo: () => (
        <ExampleShell>
          <PlainPage />
        </ExampleShell>
      ),
    },
    {
      name: "Links of the app's own, and More",
      solo: true,
      Demo: () => (
        <ExampleShell
          nav={LONG_NAV}
          currentPath="/storage"
          phoneItems={[
            { label: "Activity", href: "/activity", icon: <IconChart /> },
            {
              label: "Achievements",
              shortLabel: "Trophies",
              href: "/trophies",
              icon: <IconList />,
            },
            { opensMenu: true, label: "More pages, showing Storage", shortLabel: "Storage" },
          ]}
        >
          <PlainPage title="Storage" />
        </ExampleShell>
      ),
    },
    {
      name: "None, with Back",
      solo: true,
      Demo: () => (
        <ExampleShell phoneNav="none">
          <PlainPage title="example/tools" back={{ href: "/" }} />
        </ExampleShell>
      ),
    },
  ],
} satisfies GalleryPage;
