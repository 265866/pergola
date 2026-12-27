import type { Browser } from "playwright-core";
import { AT, makeOverview } from "../apps/shared/data";
import { check, DESKTOP, openTab, STILL } from "./browser";
import { installProbe } from "./probe";
import type { Site } from "./site";

/** What a server would send for a page of so many rows. */
export const answer = (rows: number, changed = 0) => JSON.stringify(makeOverview(rows, changed));

/** Opens the page that polls, on a pretend clock, with its first answer already drawn. */
export async function openLive(
  browser: Browser,
  site: Site,
  { rows, every, count }: { rows: number; every: number | null; count: boolean },
) {
  const context = await browser.newContext({ ...DESKTOP, ...STILL });
  const { page, cdp, problems } = await openTab(context, site, { counts: count });
  await page.addInitScript(installProbe, { count, clock: "pretend", at: AT } as const);
  await page.addInitScript(
    (live) => Object.assign(window, { live: { ...live, polls: 0, reload: async () => {} } }),
    { answer: answer(rows), every },
  );
  await page.goto(`${site.url}live.html`);
  await page.waitForFunction(
    (wanted) => document.querySelectorAll("tbody tr a").length === wanted,
    rows,
  );
  await page.evaluate(async () => {
    await document.fonts.ready;
    await window.probe.painted();
    await window.probe.painted();
  });
  const close = async () => {
    check(problems, `The live page with ${rows} rows`);
    await context.close();
  };
  return { page, cdp, close };
}
