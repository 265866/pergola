import type { BrowserContext, CDPSession } from "playwright-core";
import { check, DESKTOP, launch, launchFresh, openTab, PHONE, STILL, totals } from "../lib/browser";
import { sizes } from "../lib/compress";
import { openSite, type Site } from "../lib/site";
import { identify, idleByModule, type Owner } from "../lib/sourcemap";
import type { Stage } from "../lib/stage";
import { about, exact, type Part, type Sample } from "../lib/types";

/** Lighthouse's slow 4G, with the delay per request that DevTools needs to match it. */
const SLOW_4G = {
  offline: false,
  latency: 562.5,
  downloadThroughput: (1474.56 * 1000) / 8,
  uploadThroughput: (675 * 1000) / 8,
};

interface Seen {
  /** Those that went to the server, a "not changed" answer included. */
  requests: number;
  bytes: number;
}

async function watchNetwork(cdp: CDPSession): Promise<Seen> {
  const seen: Seen = { requests: 0, bytes: 0 };
  await cdp.send("Network.enable");
  cdp.on("Network.responseReceived", ({ response }) => {
    if (!response.fromDiskCache) seen.requests += 1;
  });
  cdp.on("Network.requestServedFromCache", () => {
    seen.requests -= 1;
  });
  // Counts what came over the wire, headers included. A file from the cache is 0.
  cdp.on("Network.loadingFinished", ({ encodedDataLength }) => {
    seen.bytes += encodedDataLength;
  });
  return seen;
}

/** Runs before the page. Keeps what the browser reports, without asking it for anything. */
function observe() {
  const found = { largest: 0, shift: 0, long: [] as { start: number; time: number }[] };
  Object.assign(window, { found });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) found.largest = entry.startTime;
  }).observe({ type: "largest-contentful-paint", buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) found.shift += (entry as unknown as Shift).value;
  }).observe({ type: "layout-shift", buffered: true });
  new PerformanceObserver((list) => {
    for (const { startTime, duration } of list.getEntries()) {
      found.long.push({ start: startTime, time: duration });
    }
  }).observe({ type: "longtask", buffered: true });
}

interface Shift {
  value: number;
}

function read() {
  const { found } = window as unknown as {
    found: { largest: number; shift: number; long: { start: number; time: number }[] };
  };
  const first = performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0;
  const [page] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  return {
    ...found,
    first,
    data: performance.getEntriesByName("bench:data")[0]?.startTime ?? 0,
    interactive: page?.domInteractive ?? 0,
    // Time over 50 ms in each long task after the first paint, as Lighthouse counts it.
    blocking: found.long
      .filter(({ start, time }) => start + time > first)
      .reduce((sum, { time }) => sum + time - 50, 0),
    rows: document.querySelectorAll("tbody tr").length,
  };
}

async function visit(context: BrowserContext, site: Site, slow: boolean) {
  const { page, cdp, problems } = await openTab(context, site);
  const seen = await watchNetwork(cdp);
  if (slow) {
    await cdp.send("Network.emulateNetworkConditions", SLOW_4G);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 6 });
  }
  await page.addInitScript(observe);
  await page.goto(`${site.url}overview.html`);
  await page.waitForFunction(() => performance.getEntriesByName("bench:data").length > 0);
  await page.evaluate(() => document.fonts.ready);
  // The observers report a frame or two late.
  await page.waitForTimeout(150);
  const result = await page.evaluate(read);
  const work = await totals(cdp);
  if (result.rows !== 70) problems.push(`drew ${result.rows} rows, not 70`);
  if (!result.first || !result.largest) problems.push("no paint was reported");
  check(problems, "The page did not load cleanly");
  await page.close();
  return { ...result, ...seen, work };
}

/** Runs in the page. Splits its rules by whether anything on it matches them, states left aside. */
function splitRules() {
  const [used, unused] = [[] as string[], [] as string[]];
  const states =
    /::?(?!(?:is|where|not|has|root|nth-child|first-child|last-child)\b)[a-z-]+(?:\([^()]*\))?/g;
  const visit = (rules: CSSRuleList) => {
    for (const rule of rules) {
      if (rule instanceof CSSStyleRule) {
        let found = true;
        try {
          found = document.querySelector(rule.selectorText.replace(states, "") || "*") !== null;
        } catch {
          // What is left of the selector cannot be read, so the rule counts as used.
        }
        (found ? used : unused).push(rule.cssText);
      } else if ("cssRules" in rule) visit(rule.cssRules as CSSRuleList);
      else used.push(rule.cssText);
    }
  };
  for (const sheet of document.styleSheets) visit(sheet.cssRules);
  return { used: used.join(""), unused: unused.join("") };
}

/**
 * The part of each page's script that did not run by the time the page was drawn. Some of it is
 * needed later, by a press. The rest is what tree shaking could not see was unused.
 */
async function idleCode(stage: Stage) {
  const apps = ["button", "frame", "overview", "form"].filter((app) => stage.has(app));
  const site = await openSite(stage, apps, { bundler: "vite" });
  const browser = await launch();
  const pages: Record<string, unknown> = {};
  for (const app of apps) {
    const context = await browser.newContext({ ...DESKTOP, ...STILL });
    const { page, cdp, problems } = await openTab(context, site);
    await cdp.send("Profiler.enable");
    await cdp.send("Profiler.startPreciseCoverage", { callCount: false, detailed: true });
    await page.goto(`${site.url}${app}.html`);
    const drawn = app === "overview" ? "tbody tr a" : ".pg-button";
    await page.waitForSelector(drawn, { state: "attached" });
    const { result } = await cdp.send("Profiler.takePreciseCoverage");
    const rules = await page.evaluate(splitRules);
    check(problems, app);
    await context.close();

    const modules = new Map<string, { owner: Owner; idle: number }>();
    let [total, idle] = [0, 0];
    for (const { name, code, map } of site.bundles.get(app)?.js ?? []) {
      const script = result.find(({ url }) => url.endsWith(`/assets/${name}`));
      if (!script || !map) continue;
      // An inner range comes after the one around it, so the last word is the right one.
      const ran = new Uint8Array(code.length).fill(1);
      for (const { startOffset, endOffset, count } of script.functions.flatMap((f) => f.ranges)) {
        ran.fill(count > 0 ? 1 : 0, startOffset, endOffset);
      }
      total += code.length;
      for (const [path, count] of idleByModule(code, map, ran)) {
        const { module, owner } = identify(path);
        modules.set(module, { owner, idle: (modules.get(module)?.idle ?? 0) + count });
        idle += count;
      }
    }
    const list = [...modules].map(([module, rest]) => ({ module, ...rest }));
    const of = (owner: Owner) => {
      const own = list.filter((one) => one.owner === owner).sort((a, b) => b.idle - a.idle);
      return { idle: own.reduce((sum, one) => sum + one.idle, 0), largest: own.slice(0, 12) };
    };
    pages[app] = {
      css: { used: sizes(rules.used), unused: sizes(rules.unused) },
      total,
      idle,
      pergola: of("pergola"),
      "base-ui": of("base-ui"),
      react: of("react").idle,
    };
  }
  await browser.close();
  await site.close();
  return { idleCode: pages };
}

export const load: Part = {
  name: "load",
  rounds: 5,
  async open(stage) {
    if (!stage.has("overview")) return { sample: async () => ({}), close: async () => {} };
    const site = await openSite(stage, ["overview"], { bundler: "vite" });
    return {
      async sample() {
        const metrics: Sample = {};
        for (const [name, view] of [
          ["desktop", DESKTOP],
          ["phone", PHONE],
        ] as const) {
          const { context, close } = await launchFresh(view);
          const slow = name === "phone";
          const first = await visit(context, site, slow);
          // The browser keeps compiled code from the second visit on, so the third is the usual one.
          await visit(context, site, false);
          const repeat = await visit(context, site, slow);
          await close();
          for (const [when, one] of [
            ["first", first],
            ["repeat", repeat],
          ] as const) {
            const at = `${name}.${when}`;
            const { script, style, layout, task } = one.work;
            const limiter = `${Math.min(100, Math.round((task / one.data) * 100))}% of the wait is work, the rest network`;
            metrics[`${at}.requests`] = exact(one.requests);
            metrics[`${at}.transfer`] = exact(one.bytes, "B");
            metrics[`${at}.first-paint`] = about(one.first, "ms", limiter);
            metrics[`${at}.largest-paint`] = about(one.largest, "ms", limiter);
            metrics[`${at}.data-shown`] = about(one.data, "ms", limiter);
            metrics[`${at}.script`] = about(script, "ms", "script");
            metrics[`${at}.style-layout`] = about(style + layout, "ms", "style and layout");
            metrics[`${at}.main-thread`] = about(task, "ms", "the page's one thread");
            metrics[`${at}.blocking`] = about(one.blocking, "ms", "long tasks");
            metrics[`${at}.layout-shift`] = about(Math.round(one.shift * 1000) / 1000, "");
          }
        }
        return metrics;
      },
      details: () => idleCode(stage),
      close: site.close,
    };
  },
};
