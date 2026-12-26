import { afterAll, beforeAll, expect, test } from "bun:test";
import { join } from "node:path";
import type { Browser, Page } from "playwright-core";
import { launchEngine } from "./harness";

/**
 * Real tabs with the real channel between them. Each has a cache of its own and a part that polls
 * `/data`, which answers after `delay` milliseconds and counts who asked. `PERGOLA_ENGINE=firefox` or
 * `webkit` runs them there.
 */
interface Asked {
  tab: string;
  at: number;
}
let browser: Browser;
let server: Bun.Server<undefined>;
let asked: Asked[] = [];
let delay = 0;

beforeAll(async () => {
  const root = join(import.meta.dir, "../..");
  const built = await Bun.build({
    entrypoints: ["/entry.tsx"],
    files: {
      "/entry.tsx": `
        import { createRoot } from "react-dom/client";
        import { createPollCache, usePoll } from ${JSON.stringify(join(root, "index.ts"))};
        import { shareTabs } from ${JSON.stringify(join(root, "poll.ts"))};
        const { tab, every, timeout } = Object.fromEntries(new URLSearchParams(location.search));
        const cache = createPollCache();
        shareTabs(cache, "robin");
        const read = ({ signal }) => fetch("/data?tab=" + tab, { signal }).then((answer) => answer.text());
        const Part = () => {
          const poll = usePoll({ key: "a", read, every: Number(every), timeout: Number(timeout), cache });
          Object.assign(window, { poll, cache });
          return <p>{poll.data}</p>;
        };
        createRoot(document.body).render(<Part />);`,
    },
    root,
    target: "browser",
    format: "iife",
    define: { "process.env.NODE_ENV": '"production"' },
  });
  const script = (await built.outputs[0]?.text()) ?? "";
  let turn = 0;
  server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request) {
      const { pathname, searchParams } = new URL(request.url);
      if (pathname === "/app.js") return new Response(script);
      if (pathname !== "/data") {
        return new Response(
          '<!doctype html><title>Tab</title><body></body><script src="/app.js"></script>',
          {
            headers: { "Content-Type": "text/html" },
          },
        );
      }
      asked.push({ tab: searchParams.get("tab") ?? "", at: performance.now() });
      await Bun.sleep(delay);
      turn += 1;
      return new Response(`answer ${turn}`);
    },
  });
  browser = await launchEngine();
});
afterAll(async () => {
  await browser?.close();
  await server?.stop(true);
});

/** Two tabs of one browser. */
async function openTabs(
  { every = 100, timeout = 20_000 },
  work: (one: Page, two: Page) => Promise<void>,
) {
  const context = await browser.newContext();
  try {
    const pages: Page[] = [];
    for (const tab of ["one", "two"]) {
      const page = await context.newPage();
      await page.goto(`${server.url}?tab=${tab}&every=${every}&timeout=${timeout}`);
      await page.waitForFunction(() => document.body.textContent?.includes("answer"));
      pages.push(page);
    }
    await work(...(pages as [Page, Page]));
  } finally {
    await context.close();
  }
}
const by = (tab: string) => asked.filter((one) => one.tab === tab).length;
const other = (tab: string) => (tab === "one" ? "two" : "one");
/** Waits for the next request, and says whose it is. */
const nextAsker = async () => {
  asked = [];
  while (asked.length === 0) await Bun.sleep(2);
  return asked[0]?.tab ?? "";
};

test.each([
  [5, 300],
  [70, 300],
  [400, 300],
])("two tabs share each request, also one that takes %p ms", async (takes, every) => {
  delay = takes;
  await openTabs({ every }, async (one, two) => {
    await Bun.sleep(2 * (takes + every));
    asked = [];
    const length = 3000;
    await Bun.sleep(length);
    // As many as a single tab would send, and one more for where the three seconds begin and end.
    expect(asked.length).toBeLessThanOrEqual(length / (takes + every) + 1);
    expect(asked.length).toBeGreaterThan(length / (takes + every) / 2);
    expect(Math.min(by("one"), by("two"))).toBe(0);
    // Both show what was read.
    const texts = () => Promise.all([one, two].map((page) => page.textContent("body")));
    let same = false;
    for (let turn = 0; turn < 50 && !same; turn += 1) {
      const [first, second] = await texts();
      same = first === second;
    }
    expect(same).toBe(true);
  });
});

test("a tab that is closed during its request leaves it to the other at once", async () => {
  delay = 3000;
  await openTabs({}, async (one, two) => {
    await Bun.sleep(200);
    const reader = await nextAsker();
    await Bun.sleep(300);
    expect(by(other(reader))).toBe(0);
    await (reader === "one" ? one : two).close();
    const from = performance.now();
    while (by(other(reader)) === 0 && performance.now() - from < 10_000) await Bun.sleep(5);
    // Long before the request would have ended.
    expect(performance.now() - from).toBeLessThan(1500);
  });
});

// Only Chromium can be told to freeze a tab.
test.skipIf(process.env.PERGOLA_ENGINE !== undefined)(
  "a tab that is frozen or crashes during its request holds the other up for a while only",
  async () => {
    delay = 1000;
    await openTabs({ timeout: 4000 }, async (one, two) => {
      const reader = await nextAsker();
      const [gone, left] = reader === "one" ? [one, two] : [two, one];
      const cdp = await gone.context().newCDPSession(gone);
      await cdp.send("Debugger.enable");
      await cdp.send("Debugger.pause");
      void gone.evaluate(() => 1).catch(() => {});
      const from = performance.now();
      delay = 5;
      while (by(other(reader)) === 0 && performance.now() - from < 10_000) await Bun.sleep(20);
      const waited = performance.now() - from;
      // As long as the read may take, because a request that is only slow looks the same.
      expect(waited).toBeGreaterThan(2000);
      expect(waited).toBeLessThan(5000);
      asked = [];
      await Bun.sleep(500);
      expect(by(other(reader))).toBeGreaterThan(2);
      expect(await left.textContent("body")).toContain("answer");
      await cdp.send("Debugger.disable").catch(() => {});
    });
  },
);
