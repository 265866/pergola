import type { Browser, CDPSession } from "playwright-core";
import { launch, totals } from "../lib/browser";
import { brotli } from "../lib/compress";
import { answer, openLive } from "../lib/live";
import { openSite, type Site } from "../lib/site";
import { about, exact, type Part, type Sample } from "../lib/types";

const HOUR = 3_600_000;
const EVERY = 30_000;
const REFRESHES = 1000;

/** An hour on the pretend clock, polling every 30 seconds for an answer that stays the same. */
async function leaveOpen(browser: Browser, site: Site, hidden: boolean): Promise<Sample> {
  const tab = await openLive(browser, site, { rows: 70, every: EVERY, count: true });
  const { hour, work } = await tab.page.evaluate(
    async ([length, away]) => {
      window.probe.start();
      if (away) window.probe.setHidden(true);
      const passed = await window.probe.advance(length);
      return { hour: passed, work: window.probe.stop() };
    },
    [HOUR, hidden] as const,
  );
  await tab.close();
  const name = hidden ? "hidden" : "visible";
  const packed = brotli(answer(70)).length;
  return {
    [`${name}.timers`]: exact(hour.timers),
    [`${name}.wakeups`]: exact(hour.wakeups),
    [`${name}.polls`]: exact(hour.polls),
    // Bodies only. Headers depend on the server, and add to every poll.
    [`${name}.wire`]: exact(hour.polls * packed, "B"),
    [`${name}.commits`]: exact(work.commits),
    [`${name}.rendered`]: exact(Object.values(work.renders).reduce((sum, one) => sum + one, 0)),
    [`${name}.domWrites`]: exact(work.domWrites),
  };
}

async function inUse(cdp: CDPSession) {
  // The second pass frees what the first one's finalizers let go of.
  await cdp.send("HeapProfiler.collectGarbage");
  await cdp.send("HeapProfiler.collectGarbage");
  const { usedSize } = await cdp.send("Runtime.getHeapUsage");
  const { nodes, listeners } = await totals(cdp);
  return { heap: usedSize / 1000, nodes, listeners };
}

async function memory(browser: Browser, site: Site): Promise<Sample> {
  const { page, cdp, close } = await openLive(browser, site, {
    rows: 70,
    every: null,
    count: false,
  });
  const answers = [answer(70, 1), answer(70, 2)];
  const refresh = (times: number) =>
    page.evaluate(
      async ([texts, turns]) => {
        for (let turn = 0; turn < turns; turn += 1) {
          window.live.answer = texts[turn % 2] ?? "";
          await window.live.reload();
        }
        await window.probe.painted();
      },
      [answers, times] as const,
    );
  // The first thousand fill the heap with compiled code, which then stops growing.
  await refresh(REFRESHES);
  const before = await inUse(cdp);
  await refresh(REFRESHES);
  const after = await inUse(cdp);
  await close();
  return {
    "memory.heap": about(before.heap, "KB", "what the page holds"),
    "memory.growth": about(after.heap - before.heap, "KB", "what 1,000 refreshes left behind"),
    "memory.nodes-growth": about(after.nodes - before.nodes, "n"),
    "memory.listeners-growth": about(after.listeners - before.listeners, "n"),
  };
}

export const hour: Part = {
  name: "hour",
  rounds: 5,
  async open(stage) {
    if (!stage.has("live")) return { sample: async () => ({}), close: async () => {} };
    const [site, browser] = await Promise.all([openSite(stage, ["live"]), launch()]);
    return {
      async sample(round) {
        const parts = [memory(browser, site)];
        if (round < 2) {
          parts.push(leaveOpen(browser, site, false), leaveOpen(browser, site, true));
        }
        return Object.assign({}, ...(await Promise.all(parts)));
      },
      close: async () => {
        await browser.close();
        await site.close();
      },
    };
  },
};
