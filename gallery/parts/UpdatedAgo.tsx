import { IconRefresh, UpdatedAgo } from "../../index";
import { ago } from "../data";
import type { GalleryPage } from "../types";

const LONG = "Waiting-for-storage-node-0123456789abcdefghijklmnopqrstuvwxyz";

const REASON = "The server gave no answer";

export default {
  part: "UpdatedAgo",
  states: [
    {
      name: "Fresh, with how often it refreshes on wide windows",
      Demo: () => <UpdatedAgo at={ago(8, "s")} interval="every 15 s" />,
    },
    {
      name: "What stands beside it does not move as it counts",
      Demo: () => (
        <div>
          {[ago(0, "s"), ago(8, "s"), ago(59, "min"), ago(3, "h")].map((at) => (
            <div className="g-row" key={at}>
              <UpdatedAgo at={at} />
              <IconRefresh size={13} />
            </div>
          ))}
        </div>
      ),
    },
    {
      name: "Another word",
      Demo: () => <UpdatedAgo at={ago(2, "h")} verb="synced" />,
    },
    { name: "Compact", Demo: () => <UpdatedAgo at={ago(8, "s")} compact /> },
    { name: "Failed", Demo: () => <UpdatedAgo at={ago(6, "min")} failed error={REASON} /> },
    {
      name: "Failed, compact",
      Demo: () => <UpdatedAgo at={ago(6, "min")} failed error={REASON} compact />,
    },
    { name: "Nothing loaded", Demo: () => <UpdatedAgo at={null} /> },
    {
      name: "Nothing loaded, and it failed",
      Demo: () => <UpdatedAgo at={null} failed error={REASON} />,
    },
    {
      name: "Hidden until 15 s old",
      Demo: () => (
        <div className="g-column">
          <UpdatedAgo at={ago(8, "s")} hideUntil={15_000} />
          <UpdatedAgo at={ago(20, "s")} hideUntil={15_000} />
        </div>
      ),
    },
    {
      name: "A long word",
      Demo: () => (
        <div className="g-column">
          <UpdatedAgo at={ago(8, "s")} verb={LONG} interval="every 15 s" />
        </div>
      ),
    },
  ],
} satisfies GalleryPage;
