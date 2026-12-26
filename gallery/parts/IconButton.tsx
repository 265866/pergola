import {
  CopyButton,
  IconButton,
  IconExternalLink,
  IconMenu,
  IconPencil,
  IconRefresh,
  IconTrash,
  NavBadge,
} from "../../index";
import type { GalleryPage } from "../types";

export default {
  part: "IconButton",
  states: [
    {
      name: "Small ones, close together",
      Demo: () => (
        <div className="g-tight">
          {["First", "Second", "Third", "Fourth", "Fifth", "Sixth"].map((name, index) =>
            index % 2 === 0 ? (
              <IconButton key={name} size="sm" label={name} icon={<IconPencil size={14} />} />
            ) : (
              <CopyButton key={name} size="sm" label={name} value={name} />
            ),
          )}
        </div>
      ),
    },
    {
      name: "Variants",
      Demo: () => (
        <div className="g-row">
          <IconButton label="Edit" icon={<IconPencil />} />
          <IconButton label="Refresh" icon={<IconRefresh />} variant="secondary" />
          <IconButton label="Add" icon={<IconPencil />} variant="primary" />
          <IconButton label="Remove" icon={<IconTrash />} variant="danger-quiet" />
        </div>
      ),
    },
    {
      name: "Small",
      Demo: () => (
        <div className="g-row">
          <IconButton size="sm" label="Edit" icon={<IconPencil size={14} />} />
          <IconButton
            size="sm"
            label="Refresh"
            icon={<IconRefresh size={14} />}
            variant="secondary"
          />
        </div>
      ),
    },
    {
      name: "Busy, spinning its own icon and with a spinner",
      Demo: () => (
        <div className="g-row">
          <IconButton label="Refreshing" icon={<IconRefresh />} variant="secondary" busy spin />
          <IconButton label="Removing" icon={<IconTrash />} variant="secondary" busy />
        </div>
      ),
    },
    {
      name: "Pressed, disabled",
      Demo: () => (
        <div className="g-row">
          <IconButton label="Edit" icon={<IconPencil />} pressed />
          <IconButton label="Edit" icon={<IconPencil />} disabled />
        </div>
      ),
    },
    {
      name: "With a badge",
      Demo: () => (
        <IconButton
          label="Open menu, 2 need attention"
          icon={<IconMenu size={18} />}
          badge={
            <NavBadge
              value={{ kind: "count", count: 2, label: "2 need attention", tone: "danger" }}
            />
          }
        />
      ),
    },
    {
      name: "Link",
      Demo: () => (
        <IconButton
          label="Open the site"
          icon={<IconExternalLink />}
          href="https://example.com/"
          external
        />
      ),
    },
  ],
} satisfies GalleryPage;
