import type { Browser, CDPSession, Page } from "playwright-core";
import type { Work } from "./probe";

export interface Counted extends Work {
  /** All components together. */
  rendered: number;
  /** Times the browser worked out styles or layout, and how many elements it did so for. */
  styles: number;
  styled: number;
  layouts: number;
  /** Calls of script functions, as a measure of script work that a busy machine does not change. */
  calls: number;
}

interface TraceEvent {
  name: string;
  ph: string;
  ts: number;
  args?: { elementCount?: number; data?: { message?: string } };
}

const CATEGORIES = [
  "devtools.timeline",
  "disabled-by-default-devtools.timeline",
  "blink.user_timing",
];

/** Counts what `act` makes the page do. Tracing slows the page, so nothing is timed here. */
export async function countWork(
  browser: Browser,
  page: Page,
  cdp: CDPSession,
  act: () => Promise<unknown>,
): Promise<Counted> {
  await cdp.send("Profiler.enable");
  await cdp.send("Profiler.startPreciseCoverage", { callCount: true, detailed: false });
  await browser.startTracing(page, { categories: CATEGORIES });
  await page.evaluate(() => {
    window.probe.start();
    performance.mark("bench:from");
  });
  await cdp.send("Profiler.takePreciseCoverage");
  await act();
  const { result } = await cdp.send("Profiler.takePreciseCoverage");
  const work = await page.evaluate(() => {
    performance.mark("bench:to");
    return window.probe.stop();
  });
  const trace: { traceEvents: TraceEvent[] } = JSON.parse(String(await browser.stopTracing()));
  await cdp.send("Profiler.stopPreciseCoverage");
  const at = (name: string) => trace.traceEvents.find((event) => event.name === name)?.ts ?? 0;
  const [from, to] = [at("bench:from"), at("bench:to")];
  if (!from || !to) throw new Error("The trace has no marks");
  const inside = trace.traceEvents.filter(({ ts, ph }) => ts >= from && ts <= to && ph !== "E");
  const styles = inside.filter(({ name }) => name === "UpdateLayoutTree");
  return {
    ...work,
    rendered: Object.values(work.renders).reduce((sum, value) => sum + value, 0),
    styles: styles.length,
    styled: styles.reduce((sum, { args }) => sum + (args?.elementCount ?? 0), 0),
    layouts: inside.filter(({ name }) => name === "Layout").length,
    calls: result
      .filter(({ url }) => url.includes("/assets/"))
      .flatMap(({ functions }) => functions)
      .reduce((sum, { ranges }) => sum + (ranges[0]?.count ?? 0), 0),
  };
}

/** The components that ran most, for each thing that was done. */
export const mostRendered = (counted: Record<string, Counted>) =>
  Object.fromEntries(
    Object.entries(counted).map(([name, { renders }]) => [
      name,
      Object.fromEntries(
        Object.entries(renders)
          .sort(([a, x], [b, y]) => y - x || (a < b ? -1 : 1))
          .slice(0, 12),
      ),
    ]),
  );
