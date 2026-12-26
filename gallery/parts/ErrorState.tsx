import { ErrorState, LinkButton } from "../../index";
import type { GalleryPage } from "../types";

const noop = () => {};
const LONG =
  "GET /items/01hq8z6y4f7mxk2v9c3b5n8p0r1s4t6w8z0a2d4f6h8j01hq8z6y4f7mxk2v9c3b5n8p0r1s4t6w8z0a2d4f6h8j answered 502";

export default {
  part: "ErrorState",
  states: [
    {
      name: "Panel, with Retry",
      Demo: () => (
        <ErrorState
          title="Could not load the alerts"
          error="The server did not answer in time."
          onRetry={noop}
        />
      ),
    },
    {
      name: "Panel, retrying, with a long message in the code font",
      Demo: () => <ErrorState error={LONG} mono onRetry={noop} retrying />,
    },
    {
      name: "Line, with Retry",
      Demo: () => <ErrorState look="line" error="the server did not answer" onRetry={noop} />,
    },
    {
      name: "Line, retrying by itself",
      Demo: () => <ErrorState look="line" title="You are offline" note="Trying again every 3 s" />,
    },
    { name: "Line, long", Demo: () => <ErrorState look="line" error={LONG} onRetry={noop} /> },
    {
      name: "Page",
      solo: true,
      Demo: () => (
        <main>
          <ErrorState
            look="page"
            title="This page stopped working"
            error="items is not a list"
            mono
            onRetry={noop}
            action={
              <LinkButton size="sm" variant="ghost" href="#overview">
                Go to the overview
              </LinkButton>
            }
          />
        </main>
      ),
    },
  ],
} satisfies GalleryPage;
