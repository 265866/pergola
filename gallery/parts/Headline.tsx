import { useState } from "react";
import { Button, Headline, Meter } from "../../index";
import type { GalleryPage } from "../types";

function Filters() {
  const [only, setOnly] = useState<string | null>("gone");
  return (
    <Headline
      state="problem"
      title={[
        {
          id: "gone",
          text: "1 taken down",
          state: "problem",
          pressed: only === "gone",
          onToggle: (on) => setOnly(on ? "gone" : null),
        },
        {
          id: "failing",
          text: "1 failing",
          state: "warning",
          pressed: only === "failing",
          onToggle: (on) => setOnly(on ? "failing" : null),
        },
        { id: "up", text: "4 up" },
      ]}
      detail="6 items · next check in 42 min"
      action={<Button variant="primary">Check now</Button>}
    />
  );
}

const noop = () => {};

export default {
  part: "Headline",
  states: [
    {
      name: "Good",
      Demo: () => <Headline state="good" title="Everything is up" detail="6 items" />,
    },
    { name: "Loading", Demo: () => <Headline state="loading" title="Loading" /> },
    {
      name: "Problem, made of parts",
      Demo: () => (
        <Headline
          state="problem"
          title={[
            { id: "gone", text: "1 taken down", state: "problem" },
            { id: "failing", text: "1 failing", state: "warning" },
          ]}
          detail="6 items · next check in 42 min"
          action={<Button variant="primary">Check now</Button>}
        />
      ),
    },
    { name: "Problem, with parts that filter", Demo: Filters },
    {
      name: "Warning, with a line above and a meter below",
      Demo: () => (
        <Headline
          state="warning"
          eyebrow="Storage"
          title="The disk is almost full"
          detail="About nine days are left"
        >
          <Meter label="Used" hideLabel value={0.91} thresholds={{ warning: 0.8, danger: 0.95 }} />
        </Headline>
      ),
    },
    {
      name: "Idle",
      Demo: () => (
        <Headline state="idle" title="Nothing is watched yet" detail="Add an item to start" />
      ),
    },
    {
      name: "The first read failed",
      Demo: () => <Headline state="loading" title="Loading" error="no answer" onRetry={noop} />,
    },
    {
      name: "A refresh failed, over the last answer",
      Demo: () => (
        <Headline
          state="good"
          title="Everything is up"
          detail="6 items"
          error="no answer"
          onRetry={noop}
        />
      ),
    },
    {
      name: "Stale without an error",
      Demo: () => <Headline state="good" title="Everything is up" detail="6 items" stale />,
    },
    {
      name: "Long and unbroken text",
      Demo: () => (
        <Headline
          state="warning"
          title="example/a-repository-with-a-very-long-name-that-has-no-place-to-break_and_goes_on_and_on is failing"
          detail="it_01hq8z6y4f7mxk2v9c3b5n8p0r1s4t6w8z0a2d4f6h8jit_01hq8z6y4f7mxk2v9c3b5n8p0r1s4t6w8z0a2d4f6h8j"
          action={<Button>Open it</Button>}
        />
      ),
    },
  ],
} satisfies GalleryPage;
