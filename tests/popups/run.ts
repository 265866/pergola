import { mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { chromium, firefox, type Page, webkit } from "playwright-core";
import { type Case, cases, check, lab, refs } from "./check";
import { site } from "./site";
import "./keyboard";
import "./layers";
import "./pointer";
import "./accessibility";
import "./lifecycle";

const {
  checkout = ".",
  browser = "chromium",
  only = "",
} = parseArgs({
  args: Bun.argv.slice(2),
  options: {
    checkout: { type: "string" },
    browser: { type: "string" },
    only: { type: "string" },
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
check(new Set(cases.map((c) => c.name)).size === cases.length, "Duplicate case name");
const report = process.env.POPUP_REPORT;
if (report) await mkdir(report, { recursive: true });
const server = await site(
  resolve(checkout),
  selected.some((t) => t.name.startsWith("speech-")),
  selected.some((t) => t.name === "hydration"),
);
const engine = await { chromium, firefox, webkit }[browser].launch();
const records: {
  name: string;
  severity: number;
  steps: string;
  source: string;
  failure: string;
  notes: string[];
}[] = [];
let current: Page | undefined,
  profile = "";
async function run(c: Case) {
  const settings = {
    viewport: { width: c.width ?? 1024, height: c.height ?? 720 },
    deviceScaleFactor: c.scale ?? 1,
    isMobile: browser !== "firefox" && !!c.touch,
    hasTouch: c.touch ?? false,
  };
  if (
    !current ||
    JSON.stringify(settings) !== profile ||
    current.viewportSize()?.height !== settings.viewport.height
  ) {
    await current?.close();
    current = await engine.newPage(settings);
    profile = JSON.stringify(settings);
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
  const page = current;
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
  records.push({ name, severity, steps, source: refs[source], failure, notes });
  console.log(failure ? "FAIL" : "PASS", name, failure, notes.join(", "));
}
try {
  console.log(`${browser} ${engine.version()}, ${selected.length} cases in ${checkout}`);
  for (const c of selected) await run(c);
  const failures = records.filter((c) => c.failure);
  if (report)
    await Bun.write(
      join(report, "results.json"),
      JSON.stringify({ browser, version: engine.version(), records }, null, 2),
    );
  console.log(`${failures.length} failed of ${records.length}`);
  if (failures.length) process.exitCode = 1;
} finally {
  await engine.close();
  await server.stop(true);
}
