import { useState } from "react";
import { Button, Headline } from "../../index";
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
      ]}
      detail="6 items · next check in 42 min"
      action={<Button variant="primary">Check now</Button>}
    />
  );
}

export default {
  part: "Headline",
  states: [
    {
      name: "Good",
      Demo: () => <Headline state="good" title="Everything is up" detail="6 items" />,
    },
    { name: "Problem, with parts that filter", Demo: Filters },
    { name: "Warning", Demo: () => <Headline state="warning" title="The disk is almost full" /> },
    { name: "Idle", Demo: () => <Headline state="idle" title="Nothing is watched yet" /> },
    { name: "Loading", Demo: () => <Headline state="loading" title="Loading" /> },
    {
      name: "Unknown",
      Demo: () => (
        <Headline state="unknown" title="Status unknown" error="no answer" onRetry={() => {}} />
      ),
    },
    {
      name: "Refresh failed",
      Demo: () => <Headline state="good" title="Everything is up" stale error="no answer" />,
    },
  ],
} satisfies GalleryPage;
