import {
  dayKey,
  type FormatSettings,
  formatAge,
  formatAges,
  formatBytes,
  formatCompact,
  formatCount,
  formatDate,
  formatDuration,
  formatLocalDay,
  formatMoney,
  formatNumber,
  formatPercent,
  formatWords,
  useFormat,
} from "../../index";
import { ago, NOW } from "../data";
import type { GalleryPage } from "../types";

const UTC: FormatSettings = { locale: "en-US", timeZone: "UTC" };

function Rows({ rows }: { rows: readonly (readonly [string, ...string[]])[] }) {
  return (
    <ul className="g-text">
      {rows.map(([name, ...texts]) => (
        <li key={name}>
          {name}: {texts.join(" · ")}
        </li>
      ))}
    </ul>
  );
}

const Numbers = () => (
  <Rows
    rows={[
      ["formatNumber", formatNumber(1_234_567), formatNumber(-1234.5, { digits: 2 })],
      ["In German", formatNumber(1_234_567.5, { settings: { locale: "de" } })],
      ["formatCompact", formatCompact(999), formatCompact(12_345), formatCompact(1_234_567)],
      ["formatCount", formatCount(1, "item"), formatCount(2, "copy", "copies")],
      ["formatBytes", formatBytes(512), formatBytes(129_000), formatBytes(20_800_000)],
      ["By 1024", formatBytes(20_800_000, { byteUnit: "binary" })],
      ["formatPercent", formatPercent(0.5), formatPercent(0.1234), formatPercent(0.00001)],
      [
        "Nearest and down",
        formatPercent(0.99999),
        formatPercent(0.99999, { digits: 2, rounding: "down" }),
      ],
      [
        "formatMoney",
        formatMoney(123_450),
        formatMoney(-500),
        formatMoney(120_000, { whole: true }),
      ],
      ["formatWords", formatWords("last_checked_at")],
      ["Unknown", formatNumber(null), formatMoney(undefined), formatBytes(Number.NaN)],
    ]}
  />
);

const Times = () => (
  <Rows
    rows={[
      ["formatDuration", formatDuration(450), formatDuration(1450), formatDuration(208_000)],
      ["In words", formatDuration(208_000, { style: "long" })],
      ["formatAge", formatAge(ago(8, "s"), NOW()), formatAge(ago(-40, "min"), NOW())],
      ["Bare", formatAge(ago(8, "s"), NOW(), "bare"), formatAge(ago(5, "h"), NOW(), "bare")],
      ["formatAges", ...formatAges([ago(130, "min"), ago(150, "min"), ago(9, "d")], NOW(), UTC)],
      ...(["time", "seconds", "day", "short", "full"] as const).map(
        (style) =>
          [
            `formatDate, ${style}`,
            formatDate(ago(5, "h"), style, { now: NOW(), settings: UTC }),
          ] as const,
      ),
      ["Another year", formatDate(ago(400, "d"), "short", { now: NOW(), settings: UTC })],
      ["formatLocalDay", formatLocalDay("2026-06-04", { now: NOW(), settings: UTC })],
      ["dayKey", dayKey(ago(5, "h"), UTC)],
    ]}
  />
);

function Provided() {
  const format = useFormat();
  return (
    <p className="g-text">
      {format.bytes(20_800_000)}, {format.age(ago(5, "h"))}, {format.date(ago(5, "h"), "short")}
    </p>
  );
}

export default {
  part: "format",
  states: [
    { name: "Numbers, sizes, shares and money", Demo: Numbers },
    { name: "Ages, lengths of time and dates", Demo: Times },
    { name: "useFormat, with the provider's settings", Demo: Provided },
  ],
} satisfies GalleryPage;
