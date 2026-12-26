import {
  formatAge,
  formatBytes,
  formatCompact,
  formatCount,
  formatDate,
  formatDuration,
  formatMoney,
  formatNumber,
  formatPercent,
} from "../../index";
import { ago, NOW } from "../data";
import type { GalleryPage } from "../types";

function Demo() {
  const rows = [
    ["formatNumber", formatNumber(1_234_567)],
    ["formatCompact", formatCompact(1_234_567)],
    ["formatCount", formatCount(1, "item")],
    ["formatBytes", formatBytes(20_800_000)],
    ["formatPercent", formatPercent(0.99999)],
    ["formatMoney", formatMoney(-123_450)],
    ["formatDuration", formatDuration(208_000)],
    ["formatAge", formatAge(ago(5, "h"), NOW())],
    ["formatDate", formatDate(ago(5, "h"), "short", { settings: { timeZone: "UTC" } })],
  ] as const;
  return (
    <ul className="g-text">
      {rows.map(([name, text]) => (
        <li key={name}>
          {name}: {text}
        </li>
      ))}
    </ul>
  );
}

export default { part: "format", states: [{ name: "One of each", Demo }] } satisfies GalleryPage;
