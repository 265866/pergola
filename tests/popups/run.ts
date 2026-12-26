import { mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { type Browser, chromium, firefox, type Page, webkit } from "playwright-core";
import { type Case, cases, check, lab, refs } from "./check";
import { signals } from "./signals";
import { site } from "./site";
import "./keyboard";
import "./layers";
import "./pointer";
import "./accessibility";
import "./lifecycle";
import "./changes";

const {
  checkout = ".",
  browser = "chromium",
  only = "",
  jobs = "4",
} = parseArgs({
  args: Bun.argv.slice(2),
  options: {
    checkout: { type: "string" },
    browser: { type: "string" },
    only: { type: "string" },
    jobs: { type: "string" },
  },
}).values;
check(
  browser === "chromium" || browser === "firefox" || browser === "webkit",
  "Choose chromium, firefox or webkit",
);
const exact = cases.some((c) => c.name === only);
const selected = cases.filter(
  (c) =>
    (exact ? c.name === only : c.name.includes(only)) && (!c.chromium || browser === "chromium"),
);
check(selected.length, `No matching cases in ${browser}`);
check(Number(jobs) >= 1, "Use at least one job");
check(new Set(cases.map((c) => c.name)).size === cases.length, "Duplicate case name");
const report = process.env.POPUP_REPORT;
if (report) await mkdir(report, { recursive: true });
const server = await site(
  resolve(checkout),
  selected.some((t) => t.name.startsWith("speech-")),
  selected.some((t) => t.name === "hydration"),
);
const records: {
  name: string;
  severity: number;
  steps: string;
  source: string;
  failure: string;
  signal: string;
  notes: string[];
}[] = [];
/** One browser of its own, so that the cases of one worker never share focus with another's. */
interface Worker {
  engine: Browser;
  current?: Page;
  profile?: string;
}
async function run(worker: Worker, c: Case) {
  const settings = {
    viewport: { width: c.width ?? 1024, height: c.height ?? 720 },
    deviceScaleFactor: c.scale ?? 1,
    isMobile: browser !== "firefox" && !!c.touch,
    hasTouch: c.touch ?? false,
  };
  if (
    !worker.current ||
    JSON.stringify(settings) !== worker.profile ||
    worker.current.viewportSize()?.height !== settings.viewport.height
  ) {
    await worker.current?.close();
    const current = await worker.engine.newPage(settings);
    worker.current = current;
    worker.profile = JSON.stringify(settings);
    current.setDefaultTimeout(2200);
    await current.route("**/*", (route) =>
      new URL(route.request().url()).origin === server.url.origin
        ? route.continue()
        : route.abort(),
    );
    await current.addInitScript(() => {
      document.addEventListener("securitypolicyviolation", (e) =>
        console.error("CSP", e.violatedDirective, e.blockedURI),
      );
    });
  }
  const page = worker.current;
  const errors: string[] = [],
    notes: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") {
      const msg = m.text().slice(0, 300);
      if (m.type() === "warning" && msg.includes("scroll-linked positioning effect"))
        notes.push(msg);
      else errors.push(msg);
    }
  });
  let failure = "";
  try {
    await page.emulateMedia({
      forcedColors: c.media === "forced" ? "active" : "none",
      contrast: c.media === "contrast" ? "more" : "no-preference",
      reducedMotion: c.media === "motion" ? "reduce" : "no-preference",
    });
    await page.goto(`${server.url.href}?${c.query ?? ""}`);
    await page.waitForFunction(() => !!window.lab);
    await c.run(lab(page, notes));
  } catch (error) {
    failure = Bun.stripANSI(String(error)).replace(/\s+/g, " ").slice(0, 430);
  } finally {
    page.removeAllListeners("pageerror");
    page.removeAllListeners("console");
  }
  if (errors.length) failure = [failure, ...new Set(errors)].filter(Boolean).join(" | ");
  if (report && (failure || c.name.startsWith("media-") || c.name === "stack-toast")) {
    await page
      .screenshot({ caret: "initial", path: join(report, `${c.name}.png`), timeout: 3000 })
      .catch((e) => notes.push(String(e)));
  }
  const { name, severity, steps, source } = c;
  let signal = "";
  const known = signals[name];
  if (known) {
    if (failure.includes(known.says)) [signal, failure] = [failure, ""];
    else failure ||= "Passes now. Take it out of signals.ts";
  }
  records.push({ name, severity, steps, source: refs[source], failure, signal, notes });
  const verdict = failure ? "FAIL" : signal ? "SIGNAL" : "PASS";
  console.log(verdict, name, failure || (signal && `${signal} ${known?.why}`), notes.join(", "));
}
const workers: Worker[] = [];
try {
  const count = Math.min(Number(jobs), selected.length);
  const type = { chromium, firefox, webkit }[browser];
  const executablePath = browser === "chromium" ? process.env.PERGOLA_CHROMIUM : undefined;
  const engines = await Promise.all(
    Array.from({ length: count }, () => type.launch(executablePath ? { executablePath } : {})),
  );
  for (const engine of engines) workers.push({ engine });
  const version = workers[0]?.engine.version();
  console.log(`${browser} ${version}, ${selected.length} cases in ${checkout}`);
  // The long ones first, so that none of them is left for the end.
  const isLong = ({ name }: Case) => /^(?:cycles|toast-pause)/.test(name);
  const queue = [...selected.filter(isLong), ...selected.filter((c) => !isLong(c))];
  await Promise.all(
    workers.map(async (worker) => {
      for (let c = queue.shift(); c; c = queue.shift()) await run(worker, c);
    }),
  );
  const failures = records.filter((c) => c.failure);
  if (report)
    await Bun.write(
      join(report, "results.json"),
      JSON.stringify({ browser, version, records }, null, 2),
    );
  const known = records.filter((c) => c.signal).length;
  console.log(`${failures.length} failed of ${records.length}, ${known} known signals`);
  if (failures.length) process.exitCode = 1;
} finally {
  await Promise.all(workers.map(({ engine }) => engine.close()));
  await server.stop(true);
}
