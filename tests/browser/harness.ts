import { afterAll, beforeAll } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type Browser, chromium, firefox, type Page, webkit } from "playwright-core";
import { buildGallery, serveGallery } from "../../gallery/build";

export interface OpenOptions {
  part: string;
  state?: string;
  width?: number;
  height?: number;
  mode?: "dark" | "light";
  theme?: string;
  /** A touch screen. Always so below 768px. */
  touch?: boolean;
}

/** Draws letters the same on every machine. A person's browser on Linux rounds them, by the font's hints. */
const STEADY = ["--font-render-hinting=none", "--disable-lcd-text"];

/** Chromium from `PERGOLA_CHROMIUM`, or the one `playwright-core install` put in its cache. */
export function launch(args = STEADY): Promise<Browser> {
  const executablePath = process.env.PERGOLA_CHROMIUM;
  return chromium.launch({
    ...(executablePath ? { executablePath } : {}),
    args,
  });
}

/** A phone has touch and no hover, as a real one does. */
export async function openFrame(browser: Browser, base: string, options: OpenOptions) {
  const { part, state, width = 1280, height = 800, mode = "dark", theme = "base" } = options;
  const phone = options.touch ?? width < 768;
  const context = await browser.newContext({
    viewport: { width, height },
    colorScheme: mode,
    reducedMotion: "reduce",
    isMobile: phone,
    hasTouch: phone,
  });
  context.setDefaultTimeout(5000);
  const page = await context.newPage();
  const problems: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning") problems.push(message.text());
  });
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("request", (request) => {
    if (!request.url().startsWith(base)) problems.push(`asked for ${request.url()}`);
  });
  const query = new URLSearchParams({ part, theme });
  if (state) query.set("state", state);
  await page.goto(`${base}frame.html?${query}`);
  await page.locator("#root > *").first().waitFor({ state: "attached" });
  await page.evaluate(() => document.fonts.ready);
  return { page, problems, close: () => context.close() };
}

/** One look at the gallery: a state that has a page of its own, or the page with all the others. */
export interface View {
  part: string;
  state: string | undefined;
}

/**
 * Every page of these parts. Give each a test of its own. A test for a whole part opens up to forty pages
 * within one limit of time, and a busy machine used that up.
 */
export async function viewsOf(parts: readonly string[]): Promise<View[]> {
  const all = await Promise.all(
    parts.map(async (part) => {
      const { default: gallery } = await import(`../../gallery/parts/${part}.tsx`);
      const states: { name: string; solo?: boolean }[] = gallery.states;
      return [
        ...(states.some((state) => !state.solo) ? [undefined] : []),
        ...states.filter((state) => state.solo).map((state) => state.name),
      ].map((state) => ({ part, state }));
    }),
  );
  return all.flat();
}

/** The engine that `PERGOLA_ENGINE` names, for the few tests that say something about each. */
export function launchEngine(): Promise<Browser> {
  const { PERGOLA_ENGINE: name } = process.env;
  if (name === "firefox") return firefox.launch();
  return name === "webkit" ? webkit.launch() : launch();
}

/** Builds and serves the gallery for one test file, and closes everything after it. */
export function galleryPages(args?: string[]) {
  let browser: Browser;
  let server: Bun.Server<undefined>;
  let folder: string;
  const pages: (() => Promise<void>)[] = [];
  beforeAll(async () => {
    folder = await mkdtemp(join(tmpdir(), "pergola-gallery-"));
    await buildGallery(folder);
    server = serveGallery(folder);
    browser = await launch(args);
  });
  afterAll(async () => {
    await Promise.all(pages.map((close) => close()));
    await browser?.close();
    await server?.stop(true);
    if (folder) await rm(folder, { recursive: true, force: true });
  });
  return async (options: OpenOptions): Promise<{ page: Page; problems: string[] }> => {
    const { page, problems, close } = await openFrame(browser, server.url.href, options);
    pages.push(close);
    return { page, problems };
  };
}
