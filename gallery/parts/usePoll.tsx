import { useState } from "react";
import { Button, createPollCache, type PollOptions, UpdatedAgo, usePoll } from "../../index";
import { ago } from "../data";
import type { GalleryPage } from "../types";

const LIST = ["example/emulator", "example/tools"];
const OLD = { data: LIST, at: ago(6, "min") };
const never = () => new Promise<string[]>(() => {});
const broken = async (): Promise<string[]> => {
  throw new Error("The server gave no answer");
};

function Shown(options: Omit<PollOptions<string[]>, "key">) {
  const poll = usePoll({ key: "items", ...options });
  const facts = [poll.loading && "loading", poll.refreshing && "refreshing"].filter(Boolean);
  return (
    <div className="g-column">
      <p className="g-text">
        Data: {poll.data?.join(", ") ?? "none"}. Now: {facts.join(", ") || "waiting"}. Error:{" "}
        {poll.error?.message ?? "none"}.
      </p>
      <UpdatedAgo at={poll.updatedAt} failed={poll.error !== null} />
    </div>
  );
}

function Counted() {
  const [reads, setReads] = useState(0);
  const [cache] = useState(createPollCache);
  const options: PollOptions<number> = {
    key: "count",
    every: null,
    cache,
    read: async () => {
      setReads((count) => count + 1);
      return reads + 1;
    },
  };
  const one = usePoll(options);
  const two = usePoll(options);
  return (
    <div className="g-column">
      <p className="g-text" role="status">
        Answer {one.data ?? "–"} here and {two.data ?? "–"} there, after {reads}{" "}
        {reads === 1 ? "read" : "reads"}.
      </p>
      <div className="g-row">
        <Button busy={one.refreshing} onClick={() => void one.reload()}>
          Read again
        </Button>
      </div>
    </div>
  );
}

export default {
  part: "usePoll",
  states: [
    { name: "Read", Demo: () => <Shown read={async () => LIST} every={15_000} /> },
    { name: "First read", Demo: () => <Shown read={never} every={15_000} /> },
    { name: "First read failed", Demo: () => <Shown read={broken} every={null} /> },
    {
      name: "Refreshing over data from the page",
      Demo: () => <Shown read={never} every={15_000} initial={OLD} />,
    },
    {
      name: "Refresh failed, and the data stays",
      Demo: () => <Shown read={broken} every={60_000} initial={OLD} />,
    },
    { name: "Paused", Demo: () => <Shown read={null} every={15_000} initial={OLD} /> },
    { name: "Two parts share a read", Demo: Counted },
  ],
} satisfies GalleryPage;
