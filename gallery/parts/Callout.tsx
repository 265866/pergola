import { Button, Callout } from "../../index";
import type { GalleryPage } from "../types";

export default {
  part: "Callout",
  states: [
    ...(["info", "ok", "warning", "danger"] as const).map((tone) => ({
      name: `Tone: ${tone}`,
      Demo: () => (
        <Callout tone={tone} title="The disk is 91% full" announce="off">
          Old copies will be removed first.
        </Callout>
      ),
    })),
    {
      name: "One line, with an action",
      Demo: () => (
        <Callout tone="warning" look="line" action={<Button size="sm">Open</Button>}>
          Checks are paused until 6 PM.
        </Callout>
      ),
    },
  ],
} satisfies GalleryPage;
