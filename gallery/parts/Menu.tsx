import { useState } from "react";
import {
  Button,
  ConfirmDialog,
  IconCopy,
  IconDownload,
  IconExternalLink,
  IconTrash,
  IconUser,
  Menu,
  type MenuEntry,
} from "../../index";
import type { GalleryPage } from "../types";

const items: readonly MenuEntry[] = [
  {
    id: "delete",
    label: "Delete",
    icon: <IconTrash size={14} />,
    danger: true,
    onSelect: () => {},
  },
  { id: "copy", label: "Copy address", icon: <IconCopy size={14} />, onSelect: () => {} },
  {
    id: "site",
    label: "Open the site",
    icon: <IconExternalLink size={14} />,
    href: "https://example.com/",
    external: true,
  },
  {
    id: "file",
    label: "Download the list",
    icon: <IconDownload size={14} />,
    href: "/list.csv",
    download: "list.csv",
  },
  { id: "check", label: "Check now", disabledReason: "A check is already running" },
  { id: "copying", label: "Copying releases", busy: true },
];

function Account() {
  const [sort, setSort] = useState("name");
  return (
    <Menu
      label="Account"
      trigger={<Button icon={<IconUser size={14} />}>robin</Button>}
      align="start"
      defaultOpen
      items={[
        { kind: "note", id: "who", content: "robin@example.com" },
        { kind: "separator", id: "line" },
        {
          kind: "choice",
          id: "sort",
          label: "Sort items by",
          value: sort,
          onChange: setSort,
          options: [
            { value: "name", label: "Name" },
            { value: "age", label: "Last copy" },
            { value: "size", label: "Size", disabledReason: "Sizes are still being read" },
          ],
        },
        { kind: "heading", id: "more", label: "More" },
        { id: "settings", label: "Settings", href: "#settings" },
        {
          id: "long",
          label: "Copy a-name-that-is-very-long-and-never-breaks-anywhere-at-all-in-one-line",
          onSelect: () => {},
        },
      ]}
    />
  );
}

function OpensDialog() {
  const [rows, setRows] = useState(["example/tools", "example/emulator"]);
  const [asked, setAsked] = useState<string | null>(null);
  return (
    <main className="g-frame" id="pg-main" tabIndex={-1}>
      <h1 className="g-text">Items</h1>
      {rows.map((row) => (
        <div className="g-row" key={row}>
          <span className="g-text">{row}</span>
          <Menu
            label={`Actions for ${row}`}
            items={[
              { id: "check", label: "Check now", disabledReason: "A check is already running" },
              { id: "delete", label: "Delete", danger: true, onSelect: () => setAsked(row) },
            ]}
          />
        </div>
      ))}
      <ConfirmDialog
        open={asked !== null}
        title={`Delete ${asked}?`}
        action="Delete item"
        tone="danger"
        onResult={(confirmed) => {
          if (confirmed) setTimeout(() => setRows((all) => all.filter((row) => row !== asked)), 50);
          setAsked(null);
        }}
      />
    </main>
  );
}

export default {
  part: "Menu",
  states: [
    {
      name: "Closed",
      Demo: () => (
        <div className="g-row">
          <Menu label="Actions for example/tools" items={items} />
          <Menu label="Actions" trigger="button" size="sm" items={items} />
        </div>
      ),
    },
    {
      name: "Open",
      solo: true,
      Demo: () => (
        <main className="g-frame">
          <h1 className="g-text">Items</h1>
          <div className="g-row">
            <Menu label="Actions" trigger="button" align="start" items={items} defaultOpen />
          </div>
        </main>
      ),
    },
    {
      name: "Choices, headings and a note",
      solo: true,
      Demo: () => (
        <main className="g-frame">
          <h1 className="g-text">Items</h1>
          <div className="g-row">
            <Account />
          </div>
        </main>
      ),
    },
    { name: "Opens a dialog", solo: true, Demo: OpensDialog },
  ],
} satisfies GalleryPage;
