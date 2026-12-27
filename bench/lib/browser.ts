import { mkdtemp, rm } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import {
  type Browser,
  type BrowserContext,
  type CDPSession,
  chromium,
  type Page,
} from "playwright-core";
import type { Site } from "./site";

/** Chromium from `PERGOLA_CHROMIUM`, or the newest headless one in Playwright's cache. */
async function executable(): Promise<string | undefined> {
  if (process.env.PERGOLA_CHROMIUM) return process.env.PERGOLA_CHROMIUM;
  const cache = join(homedir(), ".cache/ms-playwright");
  const glob = new Bun.Glob("chromium_headless_shell-*/*/{chrome-headless-shell,headless_shell}");
  const found = await Array.fromAsync(glob.scan(cache)).catch(() => []);
  const newest = found.sort((a, b) => a.localeCompare(b, "en", { numeric: true })).pop();
  return newest ? join(cache, newest) : undefined;
}

const COMMON = ["--font-render-hinting=none", "--disable-lcd-text"];

export async function options(args: readonly string[] = []) {
  const executablePath = await executable();
  return { ...(executablePath ? { executablePath } : {}), args: [...COMMON, ...args] };
}

/** Frames come as soon as the work is done, so a time is the work and not the wait for a screen. */
export async function launch(): Promise<Browser> {
  return chromium.launch(await options(["--disable-gpu-vsync", "--disable-frame-rate-limit"]));
}

export const DESKTOP = { viewport: { width: 1280, height: 800 } };
export const PHONE = {
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 3,
};

/** Still pictures: an animation draws a different number of frames each time. */
export const STILL = { colorScheme: "dark", reducedMotion: "reduce" } as const;

/** A browser with a cache on disk, as a person's has, and nothing in it yet. */
export async function launchFresh(view: typeof DESKTOP | typeof PHONE) {
  const folder = await mkdtemp(join(tmpdir(), "pergola-profile-"));
  const context = await chromium.launchPersistentContext(folder, {
    ...(await options()),
    ...view,
    ...STILL,
  });
  const close = async () => {
    await context.close();
    await rm(folder, { recursive: true, force: true });
  };
  return { context, close };
}

export interface Tab {
  page: Page;
  cdp: CDPSession;
  /** Console errors, failed requests and requests to anywhere else. */
  problems: string[];
}

/** How long a page may take to show something, in milliseconds. */
const PATIENCE = 8000;
/** What `exercise` takes on a machine that has nothing else to do, on the slow side. */
const USUAL = 100;

/** A fixed piece of work, which takes as much longer as the machine is slow or busy. */
function exercise(): number {
  let sum = 0;
  for (let index = 0; index < 40_000_000; index += 1) sum = (sum + index) % 1_000_003;
  return sum;
}

/**
 * How long to wait where work is counted and nothing is timed: longer by as much as this machine is slower than
 * usual now, up to five times. So a page that is slow by itself still fails, and one on a busy machine does not.
 */
async function patienceNow(page: Page): Promise<number> {
  const begun = performance.now();
  await page.evaluate(exercise);
  return PATIENCE * Math.min(5, Math.max(1, (performance.now() - begun) / USUAL));
}

export async function openTab(
  context: BrowserContext,
  site: Site,
  { counts = false }: { counts?: boolean } = {},
): Promise<Tab> {
  const page = await context.newPage();
  page.setDefaultTimeout(counts ? await patienceNow(page) : PATIENCE);
  const problems: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning") problems.push(message.text());
  });
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("requestfailed", (request) => problems.push(`failed: ${request.url()}`));
  page.on("request", (request) => {
    if (!request.url().startsWith(site.url)) problems.push(`asked for ${request.url()}`);
  });
  page.on("response", (response) => {
    if (response.status() >= 400) problems.push(`${response.status()} for ${response.url()}`);
  });
  const cdp = await context.newCDPSession(page);
  // The thread's own CPU time, which leaves out waiting for other programs on a busy machine.
  await cdp.send("Performance.enable", { timeDomain: "threadTicks" });
  return { page, cdp, problems };
}

/** The browser's own totals for the page. Times are CPU time of its main thread, in milliseconds. */
export async function totals(cdp: CDPSession) {
  const { metrics } = await cdp.send("Performance.getMetrics");
  const read = (name: string) => metrics.find((metric) => metric.name === name)?.value ?? 0;
  return {
    script: read("ScriptDuration") * 1000,
    style: read("RecalcStyleDuration") * 1000,
    layout: read("LayoutDuration") * 1000,
    task: read("TaskDuration") * 1000,
    layouts: read("LayoutCount"),
    styles: read("RecalcStyleCount"),
    nodes: read("Nodes"),
    listeners: read("JSEventListeners"),
  };
}

export type Totals = Awaited<ReturnType<typeof totals>>;

export const minus = (after: Totals, before: Totals): Totals => {
  const difference = { ...after };
  for (const key of Object.keys(after) as (keyof Totals)[]) difference[key] -= before[key];
  return difference;
};

/** Which kind of work took the most, with its share of the thread's time. */
export function limiterOf({ script, style, layout, task }: Totals): string {
  const other = Math.max(0, task - script - style - layout);
  const kinds = { script, style, layout, "paint and other": other };
  const [name, time] = Object.entries(kinds).reduce((a, b) => (b[1] > a[1] ? b : a));
  const sum = script + style + layout + other;
  return sum > 0 ? `${name} ${Math.round((time / sum) * 100)}%` : "nothing ran";
}

export function check(problems: readonly string[], what: string): void {
  if (problems.length > 0) throw new Error(`${what}: ${problems.slice(0, 5).join("; ")}`);
}
