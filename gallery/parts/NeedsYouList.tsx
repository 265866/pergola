import { useState } from "react";
import { type NeedsYouItem, NeedsYouList, type NeedsYouRun, useNeedsYouRuns } from "../../index";
import { ago } from "../data";
import { MORE_NEEDS, NEEDS } from "../example/needs";
import type { GalleryPage } from "../types";

const noop = () => {};

/** Runs that stand still, to show each state of one. */
const still = (...runs: NeedsYouRun[]) => ({
  start: noop,
  get: (id: string) => runs.find((run) => run.id === id),
  finished: runs.filter((run) => run.state === "done"),
  open: runs.filter((run) => run.state !== "done"),
});

const item = (id: string, title: string): NeedsYouItem => ({
  id,
  severity: "overdue",
  category: "Backups",
  since: ago(26, "h"),
  title,
  detail: "The last one is from Thursday.",
  action: { label: "Back up now", shortLabel: "Back up", run: async () => "Backed up" },
});

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Each fix takes a moment, and the next read then leaves its item out, as a real one would. */
function Live() {
  const runs = useNeedsYouRuns();
  const [left, setLeft] = useState(["photos", "notes", "music"]);
  const items = left.map((name) => ({
    ...item(name, `The backup of ${name} did not run`),
    action: {
      label: "Back up now",
      shortLabel: "Back up",
      run: async () => {
        await wait(60);
        if (name === "music") throw new Error("The disk is full");
        setTimeout(() => setLeft((names) => names.filter((one) => one !== name)), 60);
        return `Backed up ${name}`;
      },
    },
  }));
  return (
    <main>
      <h1 className="pg-sr-only">Overview</h1>
      <NeedsYouList items={items} runs={runs} />
    </main>
  );
}

export default {
  part: "NeedsYouList",
  states: [
    { name: "Two items", Demo: () => <NeedsYouList items={NEEDS} /> },
    {
      name: "Without a severity",
      Demo: () => <NeedsYouList items={NEEDS.map((item) => ({ ...item, severity: undefined }))} />,
    },
    { name: "First load", Demo: () => <NeedsYouList items={[]} loading /> },
    {
      name: "In a rail",
      Demo: () => (
        <div style={{ maxWidth: 304 }}>
          <NeedsYouList items={[...NEEDS, ...MORE_NEEDS]} />
        </div>
      ),
    },
    {
      name: "A note, a code, another site and no action, then the rest",
      Demo: () => <NeedsYouList items={[...MORE_NEEDS, ...NEEDS]} limit={3} />,
    },
    {
      name: "Running, done and failed",
      Demo: () => (
        <NeedsYouList
          items={[
            item("a", "The backup of photos did not run"),
            item("b", "The backup of notes did not run"),
            item("c", "The backup of music did not run"),
          ]}
          runs={still(
            { id: "a", title: "", state: "running", text: "", at: 0 },
            { id: "b", title: "", state: "done", text: "Backed up, 2.1 GB", at: 0 },
            { id: "c", title: "", state: "failed", text: "The disk is full", at: 0 },
          )}
        />
      ),
    },
    {
      name: "A result whose item has gone, and nothing left",
      Demo: () => (
        <NeedsYouList
          items={[]}
          runs={still({
            id: "a",
            title: "The backup of photos did not run",
            state: "done",
            text: "Backed up, 2.1 GB",
            at: 0,
          })}
        />
      ),
    },
    { name: "Nothing", Demo: () => <NeedsYouList items={[]} /> },
    {
      name: "Failed",
      Demo: () => <NeedsYouList items={[]} error="the server did not answer" onRetry={noop} />,
    },
    {
      name: "A refresh failed, over the last answer",
      Demo: () => (
        <NeedsYouList items={NEEDS.slice(0, 1)} error="the server did not answer" onRetry={noop} />
      ),
    },
    {
      name: "Long and unbroken text",
      Demo: () => (
        <NeedsYouList
          items={[
            {
              id: "long",
              severity: "blocking",
              category: "Copies of repositories and models from other places",
              since: ago(8, "h"),
              title:
                "example/a-repository-with-a-very-long-name-that-has-no-place-to-break_and_goes_on_and_on was taken down",
              detail:
                "it_01hq8z6y4f7mxk2v9c3b5n8p0r1s4t6w8z0a2d4f6h8jit_01hq8z6y4f7mxk2v9c3b5n8p0r1s4",
              action: { label: "Review what is left of it", shortLabel: "Review", href: "#review" },
            },
          ]}
        />
      ),
    },
    { name: "A fix that removes its item", solo: true, Demo: Live },
  ],
} satisfies GalleryPage;
