import { IconClock, StatusLabel, type Tone } from "../../index";
import type { GalleryPage } from "../types";

const TONES: readonly (readonly [Tone, string])[] = [
  ["ok", "Up"],
  ["neutral", "Paused"],
  ["info", "Reply ready"],
  ["warning", "Failing"],
  ["danger", "Taken down"],
];
const LONG = "Offline since the power went out in the north building on Thursday evening";

export default {
  part: "StatusLabel",
  states: [
    ...(["auto", "dot", "pill", "outline"] as const).map((look) => ({
      name: `Look: ${look}`,
      Demo: () => (
        <div className="g-row">
          {TONES.map(([tone, word]) => (
            <StatusLabel key={tone} tone={tone} look={look}>
              {word}
            </StatusLabel>
          ))}
        </div>
      ),
    })),
    {
      name: "Codes, an icon, a color of the app's own, and a test",
      Demo: () => (
        <div className="g-row">
          <StatusLabel tone="danger" mono title="The server is overloaded">
            529
          </StatusLabel>
          <StatusLabel tone="warning" icon={<IconClock size={11} />}>
            Due in 3 h
          </StatusLabel>
          <StatusLabel tone="neutral" color="var(--pg-series-3)">
            In a game
          </StatusLabel>
          <StatusLabel tone="neutral" dashed>
            Draft
          </StatusLabel>
          <StatusLabel tone="warning" look="outline" dashed>
            Test run
          </StatusLabel>
        </div>
      ),
    },
    {
      name: "Long text, wrapped and cut",
      Demo: () => (
        <div className="g-column" style={{ maxWidth: 200 }}>
          <StatusLabel tone="neutral" overflow="wrap">
            {LONG}
          </StatusLabel>
          <StatusLabel tone="danger" overflow="wrap">
            {LONG}
          </StatusLabel>
          <StatusLabel tone="danger" overflow="cut">
            {LONG}
          </StatusLabel>
        </div>
      ),
    },
  ],
} satisfies GalleryPage;
