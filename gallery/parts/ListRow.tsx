import { useState } from "react";
import {
  Badge,
  Button,
  IconBox,
  IconButton,
  IconTrash,
  List,
  ListRow,
  Meter,
  StatusLabel,
} from "../../index";
import type { GalleryPage } from "../types";

const remove = <IconButton size="sm" label="Remove" icon={<IconTrash size={14} />} />;

function Expandable() {
  const [open, setOpen] = useState(true);
  return (
    <List label="Folders" framed>
      <ListRow
        title="Three files changed"
        end="2.1 MB"
        actions={remove}
        more={<p className="g-text">Two were added and one was removed.</p>}
        open={open}
        onOpenChange={setOpen}
      />
      <ListRow title="Nothing changed" more={<p className="g-text">Not a thing.</p>} />
    </List>
  );
}

export default {
  part: "ListRow",
  states: [
    {
      name: "Links, one of them chosen, with buttons that still work",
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
            start={<IconBox />}
            title="example/emulator"
            tags={<StatusLabel tone="danger">Taken down</StatusLabel>}
            detail="Repository"
            end="20.8 MB"
            endDetail="8 h ago"
            href="#emulator"
            actions={
              <>
                <Button size="sm">Keep</Button>
                {remove}
              </>
            }
            selected
          />
          <ListRow title="The project's own page" href="https://example.com" external chevron />
        </List>
      ),
    },
    { name: "Rows that open", Demo: Expandable },
    {
      name: "Plain, just arrived, set aside, and with a line below",
      Demo: () => (
        <List label="Items" framed>
          <ListRow title="sample/tile-engine" end="129 kB" actions={remove} />
          <ListRow title="sample/new-thing" end="1 kB" fresh />
          <ListRow title="sample/old-thing" detail="Paused in May" end="4 kB" muted />
          <ListRow
            title="Photos"
            end="412 of 500 GB"
            below={<Meter label="Photos" hideLabel value={0.82} />}
          />
        </List>
      ),
    },
    {
      name: "Long and unbroken text",
      Demo: () => (
        <List label="Long" framed>
          <ListRow
            start={<IconBox />}
            title="example/a-repository-with-a-very-long-name-that-has-no-place-to-break_and_goes_on"
            tags={<Badge>latest</Badge>}
            detail="it_01hq8z6y4f7mxk2v9c3b5n8p0r1s4t6w8z0a2d4f6h8jit_01hq8z6y4f7mxk2v9c3b5n8p0r1s4"
            end="123,456,789 bytes"
            actions={<Button size="sm">Remove it</Button>}
            href="#long"
            chevron
          />
        </List>
      ),
    },
  ],
} satisfies GalleryPage;
