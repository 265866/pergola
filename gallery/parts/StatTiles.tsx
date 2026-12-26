import { StatTile, StatTiles } from "../../index";
import type { GalleryPage } from "../types";

const tiles = (
  <>
    <StatTile label="Items" value="48" note="6 added this week" />
    <StatTile label="Copied today" value="1.2" unit="GB" delta={{ text: "+12%", tone: "ok" }} />
    <StatTile label="Failing" value="1" tone="warning" href="#failing" />
    <StatTile label="Oldest copy" value={null} />
  </>
);

export default {
  part: "StatTiles",
  states: [
    { name: "Tiles", Demo: () => <StatTiles label="Totals">{tiles}</StatTiles> },
    { name: "Inline", Demo: () => <StatTiles look="inline">{tiles}</StatTiles> },
    {
      name: "First load",
      Demo: () => (
        <StatTiles>
          <StatTile label="Items" value={null} loading />
          <StatTile label="Copied today" value={null} loading />
        </StatTiles>
      ),
    },
  ],
} satisfies GalleryPage;
