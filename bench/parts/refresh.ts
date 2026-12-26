import type { Browser, CDPSession } from "playwright-core";
import { launch, limiterOf, minus, totals } from "../lib/browser";
import { type Counted, countWork, mostRendered } from "../lib/count";
import { answer, openLive } from "../lib/live";
import { openSite, type Site } from "../lib/site";
import { about, calls, exact, type Part, type Sample } from "../lib/types";

const COUNTS = [
  "rendered",
  "commits",
  "domWrites",
  "styles",
  "styled",
  "layouts",
  "calls",
] as const;
const ROWS = [70, 500] as const;
const TIMES = 15;
const BATCHES = 4;

async function counts(browser: Browser, site: Site) {
  const seen: Record<string, Counted> = {};
  for (const rows of ROWS) {
    const { page, cdp, close } = await openLive(browser, site, { rows, every: null, count: true });
    const reload = (text: string) =>
      page.evaluate(async (next) => {
        window.live.answer = next;
        await window.live.reload();
        await window.probe.painted();
        await window.probe.painted();
      }, text);
    // The first refresh sets things up that later ones find ready.
    await reload(answer(rows));
    seen[`same-${rows}`] = await countWork(browser, page, cdp, () => reload(answer(rows)));
    seen[`one-changed-${rows}`] = await countWork(browser, page, cdp, () =>
      reload(answer(rows, 1)),
    );
    if (rows === 70) {
      seen["clock-70.second"] = await countWork(browser, page, cdp, () =>
        page.evaluate(async () => {
          await window.probe.advance(1000);
          await window.probe.painted();
        }),
      );
      seen["clock-70.minute"] = await countWork(browser, page, cdp, () =>
        page.evaluate(async () => {
          for (let second = 0; second < 60; second += 1) {
            await window.probe.advance(1000);
            await window.probe.painted();
          }
        }),
      );
    }
    await close();
  }
  return seen;
}

/** The middle one, so a single interruption does not decide a round. */
const middle = (list: number[]) => list.sort((a, b) => a - b)[list.length >> 1] ?? 0;

/**
 * Runs in batches and keeps the CPU time of the quietest, because other programs only ever add to it.
 * At full speed: slowing the CPU works by stopping the thread now and then, which adds more noise to
 * work this short than the work itself.
 */
async function time(
  name: string,
  cdp: CDPSession,
  batch: () => Promise<number[]>,
): Promise<Sample> {
  const paints: number[] = [];
  const batches: { cpu: number; limiter: string }[] = [];
  for (let turn = 0; turn < BATCHES; turn += 1) {
    const before = await totals(cdp);
    paints.push(...(await batch()));
    const work = minus(await totals(cdp), before);
    batches.push({ cpu: work.task / TIMES, limiter: limiterOf(work) });
  }
  const { cpu, limiter } = batches.reduce((a, b) => (b.cpu < a.cpu ? b : a));
  const paint = middle(paints);
  const waits = cpu < paint * 0.75 ? "waiting for the screen's next frame" : limiter;
  return {
    [`${name}.paint`]: about(paint, "ms", waits),
    [`${name}.cpu`]: about(cpu, "ms", limiter),
  };
}

async function times(browser: Browser, site: Site): Promise<Sample> {
  const metrics: Sample = {};
  for (const rows of ROWS) {
    const { page, cdp, close } = await openLive(browser, site, { rows, every: null, count: false });
    const refresh = (texts: string[]) =>
      page.evaluate(async (answers) => {
        const found: number[] = [];
        for (const next of answers) {
          window.live.answer = next;
          const from = window.probe.now();
          await window.live.reload();
          found.push((await window.probe.painted()) - from);
        }
        return found;
      }, texts);
    const same = Array.from({ length: TIMES }, () => answer(rows));
    const changed = Array.from({ length: TIMES }, (_, turn) => answer(rows, turn + 1));
    await refresh([...same, ...changed]);
    Object.assign(metrics, await time(`same-${rows}`, cdp, () => refresh(same)));
    Object.assign(metrics, await time(`one-changed-${rows}`, cdp, () => refresh(changed)));
    if (rows === 70) {
      const tick = () =>
        page.evaluate(async (turns) => {
          const found: number[] = [];
          for (let turn = 0; turn < turns; turn += 1) {
            const from = window.probe.now();
            await window.probe.advance(1000);
            found.push((await window.probe.painted()) - from);
          }
          return found;
        }, TIMES);
      Object.assign(metrics, await time("clock-70.second", cdp, tick));
    }
    await close();
  }
  return metrics;
}

export const refresh: Part = {
  name: "refresh",
  rounds: 5,
  async open(stage) {
    if (!stage.has("live")) return { sample: async () => ({}), close: async () => {} };
    const [site, named, browser] = await Promise.all([
      openSite(stage, ["live"]),
      openSite(stage, ["live"], { minify: false }),
      launch(),
    ]);
    let last: Record<string, Counted> = {};
    return {
      async sample(round) {
        const metrics: Sample = {};
        if (round < 2) {
          last = await counts(browser, named);
          for (const [name, counted] of Object.entries(last)) {
            for (const kind of COUNTS) metrics[`${name}.${kind}`] = exact(counted[kind]);
            metrics[`${name}.calls`] = calls(counted.calls);
          }
        }
        return { ...metrics, ...(await times(browser, site)) };
      },
      details: async () => ({ renders: mostRendered(last) }),
      close: async () => {
        await browser.close();
        await Promise.all([site.close(), named.close()]);
      },
    };
  },
};
