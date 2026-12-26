import { Badge, Button, Card, IconServer, List, ListRow, StatusLabel } from "../../index";
import type { GalleryPage } from "../types";

export default {
  part: "Card",
  states: [
    {
      name: "Title, status and footer",
      Demo: () => (
        <Card
          title="Worker 1"
          icon={<IconServer />}
          subtitle="wk-4f1a0c"
          monoSubtitle
          end={<StatusLabel tone="ok">Running</StatusLabel>}
          footer={<Button size="sm">Restart</Button>}
        >
          <p className="g-text">Copying two items.</p>
        </Card>
      ),
    },
    {
      name: "The whole card is a link, and the button in it still works",
      Demo: () => (
        <div className="g-column" style={{ maxWidth: "none" }}>
          <Card
            title="Worker 2"
            href="#worker-2"
            end={<StatusLabel tone="warning">Slow</StatusLabel>}
            footer={<Button size="sm">Restart</Button>}
          >
            <p className="g-text">Four items wait for it.</p>
          </Card>
          <Card title="Worker 3" href="#worker-3" raised>
            <p className="g-text">Raised, and idle.</p>
          </Card>
        </div>
      ),
    },
    {
      name: "A list that reaches the edges",
      Demo: () => (
        <Card title="Queue" end={<Badge>2</Badge>} padding="none">
          <List label="Queue">
            <ListRow title="example/tools" end="29.0 MB" />
            <ListRow title="sample/tile-engine" end="129 kB" />
          </List>
        </Card>
      ),
    },
    {
      name: "Busy, without a title",
      Demo: () => (
        <Card aria-label="Preview" busy>
          <p className="g-text">The next page is on its way.</p>
        </Card>
      ),
    },
    {
      name: "Edge to edge on a phone",
      Demo: () => (
        <Card title="config.toml" bleed>
          <p className="g-text">On a phone this has no sides.</p>
        </Card>
      ),
    },
    {
      name: "Long and unbroken text",
      Demo: () => (
        <Card
          title="example/a-repository-with-a-very-long-name-that-has-no-place-to-break_and_goes_on"
          subtitle="it_01hq8z6y4f7mxk2v9c3b5n8p0r1s4t6w8z0a2d4f6h8jit_01hq8z6y4f7mxk2v9c3b5n8p0r1s4"
          monoSubtitle
          end={<StatusLabel tone="danger">Taken down</StatusLabel>}
        />
      ),
    },
  ],
} satisfies GalleryPage;
