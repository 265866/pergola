import { Button, Card, IconServer, StatusLabel } from "../../index";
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
      name: "The whole card is a link",
      Demo: () => (
        <Card title="Worker 2" href="#worker-2">
          <p className="g-text">Idle.</p>
        </Card>
      ),
    },
  ],
} satisfies GalleryPage;
