import { IconPlus, Page, PageHeader, StatusLabel } from "../../index";
import { ExampleShell } from "../example/shell";
import type { GalleryPage } from "../types";

export default {
  part: "PageHeader",
  states: [
    { name: "Title only", Demo: () => <PageHeader title="Watchlist" /> },
    {
      name: "Count, status, facts and actions",
      Demo: () => (
        <PageHeader
          title="example/tools"
          count={12}
          status={<StatusLabel tone="danger">Taken down</StatusLabel>}
          meta="Repository · copied 2 min ago"
          actions={[
            {
              id: "add",
              label: "Add item",
              icon: <IconPlus size={14} />,
              primary: true,
              onSelect: () => {},
            },
            { id: "check", label: "Check now", keep: true, onSelect: () => {} },
            { id: "delete", label: "Delete", danger: true, disabledReason: "It is still copying." },
          ]}
        />
      ),
    },
    {
      name: "A whole page",
      solo: true,
      Demo: () => (
        <ExampleShell currentPath="/watchlist">
          <Page
            title="example/tools"
            crumbs={[{ label: "Watchlist", href: "/watchlist" }]}
            back={{ href: "/watchlist" }}
            updatedAt={null}
            onRefresh={() => {}}
            meta="Repository"
          />
        </ExampleShell>
      ),
    },
  ],
} satisfies GalleryPage;
