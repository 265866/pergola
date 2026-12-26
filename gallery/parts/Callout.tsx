import { Button, Callout, IconBox, LinkButton, type Tone } from "../../index";
import type { GalleryPage } from "../types";

const noop = () => {};
const small = <Button size="sm">Open</Button>;

export default {
  part: "Callout",
  states: [
    ...(["info", "ok", "warning", "danger", "neutral"] satisfies Tone[]).map((tone) => ({
      name: `Tone: ${tone}`,
      Demo: () => (
        <Callout tone={tone} title="The disk is 91% full" announce="off">
          Old copies will be removed first.
        </Callout>
      ),
    })),
    {
      name: "A color of the app's own",
      Demo: () => (
        <Callout color="var(--pg-series-5)" title="Moved to another owner" icon={<IconBox />}>
          The copy from this morning stays.
        </Callout>
      ),
    },
    {
      name: "Only a title, and only text",
      Demo: () => (
        <div className="g-column" style={{ maxWidth: "none" }}>
          <Callout tone="ok" title="Saved" />
          <Callout icon={null}>
            The next check starts in 42 minutes.{" "}
            <LinkButton variant="link" href="#settings">
              Change how often
            </LinkButton>
          </Callout>
        </div>
      ),
    },
    {
      name: "With actions, and with a close button",
      Demo: () => (
        <Callout
          tone="warning"
          title="Checks are paused"
          action={
            <>
              <Button size="sm">Start again</Button>
              <Button size="sm" variant="ghost">
                Why
              </Button>
            </>
          }
          onDismiss={noop}
        >
          Nobody is told when an item goes down.
        </Callout>
      ),
    },
    {
      name: "One line each, in a stack",
      Demo: () => (
        <div className="g-column" style={{ maxWidth: "none" }}>
          <Callout tone="warning" look="line" action={small}>
            Checks are paused until 6 PM.
          </Callout>
          <Callout tone="danger" look="line" title="No answer" announce="off">
            The last copy is from 8:12.
          </Callout>
          <Callout look="line" onDismiss={noop}>
            A new version is ready.
          </Callout>
        </div>
      ),
    },
    {
      name: "Solid, for something that cannot wait",
      Demo: () => (
        <Callout tone="danger" solid title="All copies have stopped" announce="off" action={small}>
          The disk is full.
        </Callout>
      ),
    },
    {
      name: "Long and unbroken text",
      Demo: () => (
        <Callout tone="danger" title="Could not copy" announce="off" action={small}>
          0x5f3a91c204be7f3a91c204be7f3a91c204be7f3a91c204be7f3a91c204be7f3a91c204be7f3a91c204be7f3a91c204be7f3a91c204be7f3a91c204be
          was refused, and so was every one after it.
        </Callout>
      ),
    },
  ],
} satisfies GalleryPage;
