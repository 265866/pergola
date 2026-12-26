import type { Row, Summary, Verdict } from "./stats";
import type { Metric } from "./types";

const number = (value: number, unit: Metric["unit"]) => {
  const places = unit === "ms" ? 1 : unit === "" ? 3 : unit === "KB" ? 0 : 0;
  return `${value.toFixed(places).replace(/\B(?=(\d{3})+(?!\d))/g, unit === "" ? "" : ",")}`;
};

export const show = ({ median, low, high }: Summary, { unit, exact }: Row) => {
  const middle = `${number(median, unit)}${unit === "n" || unit === "" ? "" : ` ${unit}`}`;
  return exact || low === high ? middle : `${middle} (${number(low, unit)}-${number(high, unit)})`;
};

export function table(lines: readonly (readonly string[])[]): string {
  const widths = lines[0]?.map((_, column) =>
    Math.max(...lines.map((line) => line[column]?.length ?? 0)),
  );
  return lines
    .map((line) =>
      line
        .map((cell, column) => cell.padEnd(widths?.[column] ?? 0))
        .join("  ")
        .trimEnd(),
    )
    .join("\n");
}

export const flag = (row: Row) =>
  row.exact && !row.repeats ? "DOES NOT REPEAT" : (row.limiter ?? "");

export const change = (a: Row, b: Row): string => {
  const gap = b.summary.median - a.summary.median;
  const share = a.summary.median === 0 ? "" : ` ${((gap / a.summary.median) * 100).toFixed(1)}%`;
  return `${gap > 0 ? "+" : gap < 0 ? "-" : ""}${number(Math.abs(gap), a.unit)}${share}`;
};

export const isNews = (verdict: Verdict) =>
  verdict !== "same" && verdict !== "no measurable difference";
