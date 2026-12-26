import { Button, Skeleton } from "../../index";
import { ExampleShell, PlainPage } from "../example/shell";
import type { GalleryPage } from "../types";

export default {
  part: "SidebarSlot",
  states: [
    {
      name: "Above the links, under them, and at the bottom",
      solo: true,
      Demo: () => (
        <ExampleShell
          sidebarTop={<Button block>2 paused</Button>}
          sidebarBody={<Skeleton lines={5} />}
          sidebarFooter={({ collapsed }) =>
            collapsed ? null : (
              <Button size="sm" variant="ghost">
                Sign out
              </Button>
            )
          }
        >
          <PlainPage />
        </ExampleShell>
      ),
    },
    {
      name: "No links at all",
      solo: true,
      Demo: () => (
        <ExampleShell nav={[]} sidebarBody={<Skeleton lines={8} />}>
          <PlainPage />
        </ExampleShell>
      ),
    },
  ],
} satisfies GalleryPage;
