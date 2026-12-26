import {
  Badge,
  Callout,
  IconBox,
  IconPlus,
  MetaRow,
  Page,
  type PageAction,
  PageHeader,
  SearchField,
  Section,
  StatusLabel,
  Tabs,
} from "../../index";
import { ExampleShell } from "../example/shell";
import type { GalleryPage } from "../types";

const nothing = () => {};

const MANY: readonly PageAction[] = [
  { id: "delete", label: "Delete", danger: true, onSelect: nothing },
  { id: "check", label: "Check now", keep: true, onSelect: nothing },
  { id: "pause", label: "Pause", onSelect: nothing },
  { id: "export", label: "Export", href: "#export", download: true },
  {
    id: "add",
    label: "Add item",
    icon: <IconPlus size={14} />,
    primary: true,
    onSelect: nothing,
  },
];

export default {
  part: "PageHeader",
  states: [
    { name: "Title only", Demo: () => <PageHeader title="Watchlist" /> },
    {
      name: "Icon, count, status and facts",
      Demo: () => (
        <PageHeader
          title="example/tools"
          icon={<IconBox size={20} />}
          count={12}
          status={<StatusLabel tone="danger">Taken down</StatusLabel>}
          meta={
            <MetaRow>
              <span>Repository</span>
              <span>copied 2 min ago</span>
              <Badge>main</Badge>
            </MetaRow>
          }
        />
      ),
    },
    {
      name: "One action, which stays on a phone",
      Demo: () => (
        <PageHeader
          title="Alerts"
          count={2}
          meta="Newest first"
          actions={[{ id: "read", label: "Mark all read", onSelect: nothing }]}
        />
      ),
    },
    {
      name: "Three actions: one busy, one blocked",
      Demo: () => (
        <PageHeader
          title="sample/speech-small"
          meta="Model · 1.1 GB"
          actions={[
            { id: "check", label: "Checking", busy: true, primary: true },
            {
              id: "copy",
              label: "Copy again",
              keep: true,
              disabledReason: "Another copy is running.",
            },
            { id: "delete", label: "Delete", danger: true, onSelect: nothing },
          ]}
        />
      ),
    },
    {
      name: "Nothing to keep on a phone, so only a menu",
      Demo: () => (
        <PageHeader
          title="example/a-repository-with-quite-a-long-name"
          status={<StatusLabel tone="ok">Up</StatusLabel>}
          meta="Copied 2 min ago"
          actions={MANY.slice(2, 4)}
        />
      ),
    },
    {
      name: "Five actions, so some are in a menu",
      Demo: () => <PageHeader title="Watchlist" count={6} actions={MANY} />,
    },
    {
      name: "Something else at the end",
      Demo: () => (
        <PageHeader
          title="Copies"
          count="1,204"
          end={<SearchField label="Search copies" value="" onChange={nothing} />}
        />
      ),
    },
    {
      name: "A long title that has no spaces",
      Demo: () => (
        <PageHeader
          title="example/a-repository-with-a-very-long-name-that-goes-on-and-on-without-any-space-in-it-at-all"
          icon={<IconBox size={20} />}
          count={3}
          meta="0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
          actions={MANY.slice(3)}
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
            onRefresh={nothing}
            icon={<IconBox size={20} />}
            count={12}
            meta="Repository · copied 2 min ago"
            actions={[
              { id: "check", label: "Check now", primary: true, onSelect: nothing },
              { id: "open", label: "Open", href: "https://example.com", external: true },
            ]}
            notice={
              <Callout tone="warning" look="line">
                The owner has archived this.
              </Callout>
            }
            tabs={
              <Tabs
                label="Item pages"
                current="code"
                tabs={[
                  { id: "code", label: "Code", href: "#code" },
                  { id: "copies", label: "Copies", href: "#copies", count: 42 },
                ]}
              />
            }
          >
            <Section title="Files" frame="padded">
              <p className="g-text">The title, its tabs and the content share one edge.</p>
            </Section>
          </Page>
        </ExampleShell>
      ),
    },
    {
      name: "Under a top bar, with nothing for the strip",
      solo: true,
      Demo: () => (
        <ExampleShell
          layout="topbar"
          currentPath="/"
          nav={[
            { label: "Items", href: "/" },
            { label: "Add item", href: "/new" },
          ]}
        >
          <Page title="Items" meta="6 watched, 1 failing">
            <Section title="Failing" frame="padded">
              <p className="g-text">The strip leaves when it could only repeat the title.</p>
            </Section>
          </Page>
        </ExampleShell>
      ),
    },
  ],
} satisfies GalleryPage;
