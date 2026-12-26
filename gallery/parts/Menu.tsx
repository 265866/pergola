import { IconCopy, IconExternalLink, IconTrash, Menu, type MenuEntry } from "../../index";
import type { GalleryPage } from "../types";

const items: readonly MenuEntry[] = [
  { id: "copy", label: "Copy address", icon: <IconCopy size={14} />, onSelect: () => {} },
  {
    id: "site",
    label: "Open the site",
    icon: <IconExternalLink size={14} />,
    href: "https://example.com/",
    external: true,
  },
  { id: "check", label: "Check now", disabledReason: "A check is already running" },
  {
    id: "delete",
    label: "Delete",
    icon: <IconTrash size={14} />,
    danger: true,
    onSelect: () => {},
  },
];

export default {
  part: "Menu",
  states: [
    { name: "Closed", Demo: () => <Menu label="Actions for example/tools" items={items} /> },
    {
      name: "Open",
      solo: true,
      Demo: () => <Menu label="Actions" trigger="button" align="start" items={items} defaultOpen />,
    },
  ],
} satisfies GalleryPage;
