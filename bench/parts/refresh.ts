import type { Browser } from "playwright-core";
import { launch, limiterOf, minus, totals } from "../lib/browser";
import { type Counted, countWork, mostRendered } from "../lib/count";
import { answer, openLive } from "../lib/live";
import { openSite, type Site } from "../lib/site";
import { about, exact, type Part, type Sample } from "../lib/types";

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
const TIMES = 10;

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

/** The middle of ten, so one interruption does not decide a round. */
const middle = (times: number[]) => times.sort((a, b) => a - b)[times.length >> 1] ?? 0;

async function times(browser: Browser, site: Site): Promise<Sample> {
  const metrics: Sample = {};
  for (const rows of ROWS) {
    const { page, cdp, close } = await openLive(browser, site, { rows, every: null, count: false });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 6 });
    const refresh = async (texts: string[]) => {
      const before = await totals(cdp);
      const list = await page.evaluate(async (answers) => {
        const found: number[] = [];
        for (const next of answers) {
          window.live.answer = next;
          const from = window.probe.now();
          await window.live.reload();
          found.push((await window.probe.painted()) - from);
          await window.probe.painted();
        }
        return found;
      }, texts);
      return { time: middle(list), limiter: limiterOf(minus(await totals(cdp), before)) };
    };
    const one = answer(rows);
    await refresh([one, answer(rows, 1), one]);
    const same = await refresh(Array.from({ length: TIMES }, () => one));
    const changed = await refresh(
      Array.from({ length: TIMES }, (_, turn) => answer(rows, turn + 1)),
    );
    metrics[`same-${rows}.paint`] = about(same.time, "ms", same.limiter);
    metrics[`one-changed-${rows}.paint`] = about(changed.time, "ms", changed.limiter);
    if (rows === 70) {
      const before = await totals(cdp);
      const list = await page.evaluate(async (turns) => {
        const found: number[] = [];
        for (let turn = 0; turn < turns; turn += 1) {
          const from = window.probe.now();
          await window.probe.advance(1000);
          found.push((await window.probe.painted()) - from);
        }
        return found;
      }, TIMES);
      const limiter = limiterOf(minus(await totals(cdp), before));
      metrics["clock-70.second.paint"] = about(middle(list), "ms", limiter);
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
