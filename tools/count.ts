import { join } from "node:path";
import type { Browser, Page } from "playwright-core";
import { DESKTOP, launch, openTab, PHONE, STILL } from "../bench/lib/browser";
import { type Bundler, build } from "../bench/lib/build";
import { add, sizes } from "../bench/lib/compress";
import { type Counted, countWork } from "../bench/lib/count";
import { limit } from "../bench/lib/limit";
import { answer, openLive } from "../bench/lib/live";
import { installProbe } from "../bench/lib/probe";
import { openSite } from "../bench/lib/site";
import { openStage, type Stage } from "../bench/lib/stage";

/** Sizes and counts of one checkout. No times, so a busy machine changes none of them. */
export type Counts = Record<string, number>;

interface Made {
  made: { dates: number };
}
interface Texts {
  labels: {
    measure(count: number): number;
    dialog(open: boolean): void;
    warn(): void;
    news(count: number): Promise<void>;
  };
  reads: number;
}
interface Starts {
  start: { begin(): void; answer(text: string): void; badge(count: number): void };
}

const APPS = ["button", "frame", "overview", "form", "everything"] as const;
const HOUR = 3_600_000;
/** At one time, for a machine with few cores and little memory. Each scene has a browser of its own. */
const BUILDS = 4;
const BROWSERS = 2;

/**
 * The app with a page that is fetched when it is opened. Without one, the library's own `import()` would be the
 * only reason to cut the script up. An app that does it at all has such a page.
 */
async function addLaterPage(stage: Stage, app: string): Promise<void> {
  const source = `import "./${app}";
Object.assign(window, { open: () => import("./later") });\n`;
  await Bun.write(join(stage.work, `apps/${app}-paged.tsx`), source);
}

async function bytes(stage: Stage): Promise<Counts> {
  await Promise.all(APPS.map((app) => addLaterPage(stage, app)));
  const pairs = APPS.flatMap((app) => (["bun", "vite"] as const).map((one) => [app, one] as const));
  const measure = async (app: string, bundler: Bundler) => {
    const { js, css } = await build(stage, `${app}-paged`, bundler);
    const first = add(js.filter((file) => file.first).map(({ code }) => sizes(code)));
    return {
      [`${app}.${bundler}.js`]: first.brotli,
      [`${app}.${bundler}.css`]: add(css.map(({ code }) => sizes(code))).brotli,
    };
  };
  const jobs = pairs.map((pair) => () => measure(...pair));
  return Object.assign({}, ...(await limit(BUILDS, jobs)));
}

/** The styles of a page that `pergola-css` made for it. */
async function trimmed(stage: Stage): Promise<Counts> {
  const library = join(stage.work, "node_modules/pergola");
  const tool = join(library, "css-cli.ts");
  if (!(await Bun.file(tool).exists())) return {};
  const measure = async (app: string) => {
    const file = `apps/${app}.trimmed.css`;
    const shared = app === "button" ? [] : ["apps/shared/shell.tsx"];
    if (app === "overview") shared.push("apps/shared/overview.tsx", "apps/shared/table.tsx");
    const command = [process.execPath, tool, `apps/${app}.tsx`, ...shared, "--out", file];
    const child = Bun.spawn(command, { cwd: stage.work, stdout: "ignore", stderr: "inherit" });
    if ((await child.exited) !== 0) throw new Error(`pergola-css failed for ${app}`);
    const built = await Bun.build({ entrypoints: [join(stage.work, file)], minify: true });
    return { [`${app}.trimmed.css`]: sizes((await built.outputs[0]?.text()) ?? "").brotli };
  };
  const jobs = APPS.map((app) => () => measure(app));
  return Object.assign({}, ...(await limit(BUILDS, jobs)));
}

const listed = (name: string, work: Counted): Counts => ({
  [`${name}.rendered`]: work.rendered,
  [`${name}.commits`]: work.commits,
  [`${name}.domWrites`]: work.domWrites,
  [`${name}.styles`]: work.styles,
  [`${name}.layouts`]: work.layouts,
  [`${name}.calls`]: work.calls,
});

/** What the page has read so far, and the row that `answer(rows, 1)` changes. */
const shown = (page: Page) =>
  page.evaluate(() => ({
    polls: (window as unknown as { live: { polls: number } }).live.polls,
    row: document.querySelectorAll("tbody tr")[5]?.textContent ?? "",
  }));

async function refresh(browser: Browser, stage: Stage, rows: number): Promise<Counts> {
  const site = await openSite(stage, ["live"], { minify: false });
  const { page, cdp, close } = await openLive(browser, site, { rows, every: null, count: true });
  const reload = (text: string) =>
    page.evaluate(async (next) => {
      const { live } = window as unknown as { live: { answer: string; reload(): Promise<void> } };
      live.answer = next;
      await live.reload();
      await window.probe.quiet();
    }, text);
  // The first refresh sets things up that later ones find ready.
  await reload(answer(rows));
  const before = await shown(page);
  const same = await countWork(browser, page, cdp, () => reload(answer(rows)));
  const between = await shown(page);
  const one = await countWork(browser, page, cdp, () => reload(answer(rows, 1)));
  const after = await shown(page);
  // Work that did not happen is cheap, so a page that shows no new row must not be counted.
  const polls = [between.polls - before.polls, after.polls - between.polls];
  if (polls.join() !== "1,1") throw new Error(`Two refreshes read ${polls.join(" and ")} times`);
  if (between.row !== before.row || after.row === before.row || !after.row.includes("Failing")) {
    throw new Error(`The changed row shows "${after.row}", and "${between.row}" before that`);
  }
  await close();
  await site.close();
  return { ...listed(`same-${rows}`, same), ...listed(`one-changed-${rows}`, one) };
}

async function hour(browser: Browser, stage: Stage, hidden: boolean): Promise<Counts> {
  const site = await openSite(stage, ["live"]);
  const tab = await openLive(browser, site, { rows: 70, every: 30_000, count: true });
  const { passed, work } = await tab.page.evaluate(
    async ([length, away]) => {
      window.probe.start();
      if (away) window.probe.setHidden(true);
      return { passed: await window.probe.advance(length), work: window.probe.stop() };
    },
    [HOUR, hidden] as const,
  );
  if (hidden) {
    // A page that is broken sleeps well too. This one has to go on when it is looked at again.
    const { polls } = await shown(tab.page);
    await tab.page.evaluate(() => window.probe.setHidden(false));
    const next = await shown(tab.page);
    if (next.polls !== polls + 1) throw new Error("The hidden page did not read on its return");
  }
  await tab.close();
  await site.close();
  const name = hidden ? "hour-hidden" : "hour-visible";
  return {
    [`${name}.wakeups`]: passed.wakeups,
    [`${name}.polls`]: passed.polls,
    [`${name}.rendered`]: Object.values(work.renders).reduce((sum, one) => sum + one, 0),
    [`${name}.domWrites`]: work.domWrites,
  };
}

/** The page as an app draws it when it is built. */
async function drawAhead(stage: Stage): Promise<string> {
  const child = Bun.spawn([process.execPath, "apps/start-page.tsx"], {
    cwd: stage.work,
    env: { ...process.env, NODE_ENV: "production" },
    stdout: "pipe",
    stderr: "inherit",
  });
  const markup = await new Response(child.stdout).text();
  if ((await child.exited) !== 0) throw new Error("The page could not be drawn ahead");
  // The policy of these pages refuses the attribute, as the one of a careful app does.
  return markup.replace(/ style="[^"]*"/g, "");
}

/**
 * A page that was drawn ahead starts on a phone: the script takes over, the data comes, and then a count in
 * the navigation. `dates` is how often a way to write dates was made ready while the data was drawn. The
 * first one takes longer than all else in that moment.
 */
async function start(browser: Browser, stage: Stage): Promise<Counts> {
  const site = await openSite(stage, ["start"], {
    minify: false,
    drawn: { start: await drawAhead(stage) },
  });
  const context = await browser.newContext({ ...PHONE, ...STILL });
  const { page, cdp, problems } = await openTab(context, site, { counts: true });
  await page.addInitScript(installProbe, { count: true, clock: "still", at: 0 } as const);
  await page.addInitScript(() => {
    const made = { dates: 0 };
    const DateTimeFormat = Intl.DateTimeFormat;
    Intl.DateTimeFormat = new Proxy(DateTimeFormat, {
      construct(target, args) {
        made.dates += 1;
        return Reflect.construct(target, args);
      },
    });
    Object.assign(window, { made });
  });
  // Placeholders wait 150 ms before they show. On a slow machine that ends before the data comes, and React hears of
  // the end of each. So no animation moves on, however long the page takes.
  await cdp.send("Animation.enable");
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 0 });
  await page.goto(`${site.url}start.html`);
  await page.evaluate(() => window.probe.quiet());
  const dates = () => page.evaluate(() => (window as unknown as Made).made.dates);
  const step = async (run: () => Promise<unknown>) => {
    await run();
    await page.evaluate(() => window.probe.quiet());
  };
  let before = 0;
  let after = 0;
  const work = await countWork(browser, page, cdp, async () => {
    await step(() => page.evaluate(() => (window as unknown as Starts).start.begin()));
    before = await dates();
    await step(() =>
      page.evaluate((text) => (window as unknown as Starts).start.answer(text), answer(8)),
    );
    after = await dates();
    await step(() => page.evaluate(() => (window as unknown as Starts).start.badge(3)));
  });
  const shown = await page.evaluate(() => ({
    rows: document.querySelectorAll("tbody tr a").length,
    badges: document.querySelectorAll(".pg-nav-badge").length,
    titles: document.querySelectorAll("tbody time[title]").length,
  }));
  if (shown.rows !== 8 || shown.badges !== 2 || shown.titles !== 8) {
    throw new Error(`The page that started shows ${JSON.stringify(shown)}`);
  }
  await context.close();
  await site.close();
  if (problems.length > 0) throw new Error(`start: ${problems.join("; ")}`);
  // Not the passes over the styles: there is one for each frame in which the spinner turns.
  const { "start.styles": _, ...counts } = listed("start", work);
  return { ...counts, "start.dates": after - before };
}

/**
 * A page with a chart on a phone, whose library writes 600 texts one after the other, to measure them. Not one of the
 * page's own elements may be styled anew for that.
 */
async function labels(browser: Browser, stage: Stage, over?: "dialog" | "toast"): Promise<Counts> {
  const site = await openSite(stage, ["labels"]);
  const context = await browser.newContext({ ...PHONE, ...STILL });
  const { page, cdp, problems } = await openTab(context, site, { counts: true });
  await page.addInitScript(installProbe, { count: true, clock: "still", at: 0 } as const);
  await page.goto(`${site.url}labels.html`);
  await page.locator("tbody tr").nth(39).waitFor({ state: "attached" });
  if (over === "dialog") {
    await page.evaluate(() => (window as unknown as Texts).labels.dialog(true));
    await page.getByRole("dialog").waitFor();
  }
  if (over === "toast") {
    await page.evaluate(() => (window as unknown as Texts).labels.warn());
    await page.getByRole("status").filter({ hasText: "Almost full" }).waitFor();
  }
  await page.evaluate(() => window.probe.quiet());
  const reads = over === "toast" ? await countReads(page) : 0;
  let sum = 0;
  const work = await countWork(browser, page, cdp, async () => {
    sum = await page.evaluate(() => (window as unknown as Texts).labels.measure(600));
  });
  if (sum === 0) throw new Error("No text had a width");
  await context.close();
  await site.close();
  if (problems.length > 0) throw new Error(`labels: ${problems.join("; ")}`);
  const name = over ? `labels-${over}` : "labels";
  return {
    [`${name}.styles`]: work.styles,
    [`${name}.styled`]: work.styled,
    ...(over === "toast" ? { [`${name}.reads`]: reads } : {}),
  };
}

/**
 * How often the page looks for elements, or asks where one is, while 12 texts change one after the other and nothing
 * else does.
 */
const countReads = (page: Page) =>
  page.evaluate(async () => {
    let reads = 0;
    const count = (owner: object, name: string) => {
      const own = Reflect.get(owner, name) as (...given: unknown[]) => unknown;
      Reflect.set(owner, name, function (this: unknown, ...given: unknown[]) {
        reads += 1;
        return own.apply(this, given);
      });
    };
    for (const name of ["querySelector", "querySelectorAll"]) {
      count(Document.prototype, name);
      count(Element.prototype, name);
    }
    count(Element.prototype, "getBoundingClientRect");
    await (window as unknown as Texts).labels.news(12);
    await window.probe.quiet();
    return reads;
  });

/** What pressing Enter on something does, up to the moment the page is still again. */
async function press(
  browser: Browser,
  stage: Stage,
  { name, rows, role, label }: { name: string; rows: number; role: Role; label: string | RegExp },
): Promise<Counts> {
  const site = await openSite(stage, ["workbench"], { minify: false });
  const context = await browser.newContext({ ...DESKTOP, ...STILL });
  const { page, cdp, problems } = await openTab(context, site, { counts: true });
  await page.addInitScript(installProbe, { count: true, clock: "still", at: 0 } as const);
  await page.goto(`${site.url}workbench.html?rows=${rows}`);
  await page.waitForFunction(
    (wanted) => document.querySelectorAll("tbody tr").length === wanted,
    rows,
  );
  const place = page.getByRole(role, { name: label });
  await (role === "columnheader" ? place.getByRole("button") : place).focus();
  await page.evaluate(() => window.probe.quiet());
  await page.evaluate((what) => window.probe.arm(what), name.split("-")[0] ?? "");
  const work = await countWork(browser, page, cdp, async () => {
    await page.keyboard.press("Enter");
    await page.evaluate(() => window.probe.result());
    await page.evaluate(() => window.probe.quiet());
  });
  await context.close();
  await site.close();
  if (problems.length > 0) throw new Error(`${name}: ${problems.join("; ")}`);
  return listed(name, work);
}

type Role = "button" | "combobox" | "switch" | "columnheader";

/** What pressing something does, besides opening a menu. No budget is about these. */
const PRESSES = [
  { name: "select", rows: 70, role: "combobox", label: "Kind" },
  { name: "dialog", rows: 70, role: "button", label: "New item" },
  { name: "switch", rows: 70, role: "switch", label: "Paused" },
  { name: "sort-500", rows: 500, role: "columnheader", label: "Size" },
] as const;
const MENU = { name: "menu", rows: 70, role: "button", label: "Item actions" } as const;

export async function count(
  checkout: string,
  { presses = true }: { presses?: boolean | undefined } = {},
): Promise<Counts> {
  const stage = await openStage(checkout);
  // Tracing takes the whole browser, so each scene that is traced has one of its own.
  const inBrowser = async (work: (browser: Browser) => Promise<Counts>) => {
    const browser = await launch();
    try {
      return await work(browser);
    } finally {
      await browser.close();
    }
  };
  try {
    const scenes: ((browser: Browser) => Promise<Counts>)[] = [
      (browser) => refresh(browser, stage, 500),
      (browser) => start(browser, stage),
      (browser) => hour(browser, stage, true),
      (browser) => hour(browser, stage, false),
      (browser) => labels(browser, stage),
      (browser) => labels(browser, stage, "dialog"),
      (browser) => labels(browser, stage, "toast"),
      ...[MENU, ...(presses ? PRESSES : [])].map(
        (scene) => (browser: Browser) => press(browser, stage, scene),
      ),
    ];
    const sizes = [await bytes(stage), await trimmed(stage)];
    const works = await limit(
      BROWSERS,
      scenes.map((scene) => () => inBrowser(scene)),
    );
    return Object.assign({}, ...sizes, ...works);
  } finally {
    await stage.close();
  }
}

if (import.meta.main) {
  const counts = await count(process.argv[2] ?? join(import.meta.dir, ".."));
  for (const [name, value] of Object.entries(counts)) console.log(`${name}\t${value}`);
}
