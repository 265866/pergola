import type { ReactNode } from "react";
import { Button, IconBox, StatTile, StatTiles } from "../../index";
import type { GalleryPage } from "../types";

const chart = (
  <svg
    style={{ display: "block", width: "100%", height: 20 }}
    viewBox="0 0 100 20"
    preserveAspectRatio="none"
    aria-hidden="true"
  >
    <polyline points="0,16 15,12 30,14 45,6 60,9 75,3 100,5" fill="none" stroke="currentColor" />
  </svg>
);

const tiles: ReactNode = (
  <>
    <StatTile label="Items" value="48" note="6 added this week" />
    <StatTile label="Copied today" value="1.2" unit="GB" delta={{ text: "+12%", tone: "ok" }} />
    <StatTile label="Failing" value="1" tone="warning" note="see which one" href="#failing" />
    <StatTile label="Oldest copy" value={null} note="no copy yet" />
  </>
);

const many = ["Load", "Memory", "Disk", "Read", "Write", "In", "Out", "Heat"];

export default {
  part: "StatTiles",
  states: [
    {
      name: "Tiles, one of them a link",
      Demo: () => <StatTiles label="Totals">{tiles}</StatTiles>,
    },
    { name: "Inline", Demo: () => <StatTiles look="inline">{tiles}</StatTiles> },
    {
      name: "First load",
      Demo: () => (
        <StatTiles>
          <StatTile label="Items" value={null} note={null} loading />
          <StatTile label="Copied today" value={null} note={null} loading />
          <StatTile label="Failing" value={null} note={null} loading />
          <StatTile label="Oldest copy" value={null} note={null} loading />
        </StatTiles>
      ),
    },
    {
      name: "Three, with an icon, a chart and a button",
      Demo: () => (
        <StatTiles columns={3}>
          <StatTile label="Copies" icon={<IconBox size={12} />} value="1,204" chart={chart} />
          <StatTile label="Errors" value="0" chart={chart} />
          <StatTile
            label="Blocked"
            value="3"
            tone="danger"
            href="#blocked"
            note={<Button variant="link">Unblock all</Button>}
          />
        </StatTiles>
      ),
    },
    {
      name: "Eight",
      Demo: () => (
        <StatTiles columns={8}>
          {many.map((label, index) => (
            <StatTile
              key={label}
              label={label}
              value={index === 7 ? null : index * 11}
              note={index === 7 ? "no sensor" : "of 100"}
            />
          ))}
        </StatTiles>
      ),
    },
    {
      name: "In a rail, with long text",
      Demo: () => (
        <div style={{ maxWidth: 304 }}>
          <StatTiles columns={3}>
            <StatTile
              label="The longest label anybody could think of"
              value="123,456,789,012,345"
            />
            <StatTile label="Failing" value="2" tone="danger" />
            <StatTile label="Paused" value="0" />
          </StatTiles>
        </div>
      ),
    },
  ],
} satisfies GalleryPage;
