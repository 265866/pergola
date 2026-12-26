import { StatusLabel, type Tone } from "../../index";
import type { GalleryPage } from "../types";

const TONES: readonly (readonly [Tone, string])[] = [
  ["ok", "Up"],
  ["neutral", "Paused"],
  ["info", "Reply ready"],
  ["warning", "Failing"],
  ["danger", "Taken down"],
];

export default {
  part: "StatusLabel",
  states: (["auto", "dot", "pill", "outline"] as const).map((look) => ({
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
} satisfies GalleryPage;
