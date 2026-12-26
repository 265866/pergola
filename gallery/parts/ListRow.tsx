import { Badge, IconBox, IconButton, IconTrash, List, ListRow } from "../../index";
import type { GalleryPage } from "../types";

export default {
  part: "ListRow",
  states: [
    {
      name: "Link, plain, open and set aside",
      Demo: () => (
        <List label="Files" framed>
          <ListRow
            start={<IconBox />}
            title="example/tools"
            tags={<Badge>latest</Badge>}
            detail="Repository"
            end="29.0 MB"
            endDetail="2 min ago"
            href="#tools"
            chevron
          />
          <ListRow
            title="sample/tile-engine"
            end="129 kB"
            actions={<IconButton size="sm" label="Remove" icon={<IconTrash size={14} />} />}
            fresh
          />
          <ListRow title="Details" more={<p className="g-text">Under the row.</p>} open />
          <ListRow title="Set aside" detail="Paused in May" muted />
        </List>
      ),
    },
  ],
} satisfies GalleryPage;
