import { useState } from "react";
import { Badge, IconLock, type Tone } from "../../index";
import type { GalleryPage } from "../types";

function Toggle({ word, on = false }: { word: string; on?: boolean }) {
  const [pressed, setPressed] = useState(on);
  return (
    <Badge pressed={pressed} onPressedChange={setPressed}>
      {word}
    </Badge>
  );
}

export default {
  part: "Badge",
  states: [
    {
      name: "Facts",
      Demo: () => (
        <div className="g-row">
          <Badge>latest</Badge>
          <Badge outline>draft</Badge>
          <Badge outline mono>
            tag:web
          </Badge>
          <Badge icon={<IconLock size={11} />}>private</Badge>
        </div>
      ),
    },
    {
      name: "Tones",
      Demo: () => (
        <div className="g-row">
          {(["ok", "info", "warning", "danger"] satisfies Tone[]).map((tone) => (
            <Badge key={tone} tone={tone}>
              {tone}
            </Badge>
          ))}
        </div>
      ),
    },
    {
      name: "Colors of the app's own",
      Demo: () => (
        <div className="g-row">
          <Badge color="var(--pg-series-1)" icon={<IconLock size={11} />}>
            Games
          </Badge>
          <Badge color="var(--pg-series-3)">Music</Badge>
          <Badge color="var(--pg-series-5)" outline>
            Maps
          </Badge>
        </div>
      ),
    },
    {
      name: "Links and toggles",
      Demo: () => (
        <div className="g-row">
          <Badge href="#v2">v2.0</Badge>
          <Toggle word="drafts" on />
          <Toggle word="forks" />
        </div>
      ),
    },
    {
      name: "Long text",
      Demo: () => (
        <div className="g-column" style={{ maxWidth: 200 }}>
          <Badge>a_tag_with_no_place_to_break_that_is_longer_than_the_room_it_has</Badge>
        </div>
      ),
    },
  ],
} satisfies GalleryPage;
