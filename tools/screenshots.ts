import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { availableParallelism, tmpdir } from "node:os";
import { join } from "node:path";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";
import { PARTS } from "../contract/parts";
import { buildGallery, serveGallery } from "../gallery/build";
import type { GalleryPage } from "../gallery/types";
import { launch, openFrame } from "../tests/browser/harness";

/**
 * Compares every gallery page with its saved picture, on a desktop and a phone, in dark and light.
 * `--update [part...]` saves new pictures. A page that still holds a stub has no picture yet.
 */
const ROOT = join(import.meta.dir, "..");
const SAVED = join(ROOT, "tests/screenshots");
const OUTPUT = join(ROOT, ".artifacts/screenshots");
const VIEWS = { desktop: { width: 1280, height: 800 }, phone: { width: 390, height: 844 } };
const MODES = ["dark", "light"] as const;
/** Pixels that may differ, for the edges of letters. A changed icon or fill is more than this. */
const ALLOWED = 40;
/** How different a pixel must be. Low enough to see a hover fill on black, which is #111111. */
const THRESHOLD = 0.03;
/** Pages at one time. With more than there are cores, a picture may take too long. */
const AT_ONCE = Math.min(16, availableParallelism());

const update = process.argv.includes("--update");
const only = new Set(process.argv.slice(2).filter((argument) => !argument.startsWith("-")));

interface Shot {
  part: string;
  state: string | undefined;
  view: keyof typeof VIEWS;
  mode: (typeof MODES)[number];
  file: string;
}

const shots: Shot[] = [];
for (const slug of [...PARTS.map((part) => part.slug), "Example"]) {
  if (only.size > 0 && !only.has(slug)) continue;
  const { default: page } = (await import(`../gallery/parts/${slug}.tsx`)) as {
    default: GalleryPage;
  };
  const states = [
    ...(page.states.some((state) => !state.solo) ? [undefined] : []),
    ...page.states.filter((state) => state.solo).map((state) => state.name),
  ];
  for (const state of states) {
    const name = state === undefined ? "all" : state.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    for (const view of ["desktop", "phone"] as const) {
      for (const mode of MODES) {
        shots.push({ part: slug, state, view, mode, file: `${slug}/${name}.${view}.${mode}.png` });
      }
    }
  }
}

const folder = await mkdtemp(join(tmpdir(), "pergola-shots-"));
await buildGallery(folder);
const server = serveGallery(folder);
const browser = await launch();
const problems: string[] = [];
const count = { same: 0, saved: 0, waiting: 0 };
const kept = new Set<string>();

async function take(shot: Shot): Promise<void> {
  const { part, state, view, mode, file } = shot;
  const {
    page,
    problems: noise,
    close,
  } = await openFrame(browser, server.url.href, {
    part,
    mode,
    ...VIEWS[view],
    ...(state === undefined ? {} : { state }),
  });
  try {
    if ((await page.locator("[data-pg-stub]").count()) > 0) {
      count.waiting += 1;
      return;
    }
    kept.add(file);
    if (view === "desktop")
      await page.mouse.move(VIEWS.desktop.width - 1, VIEWS.desktop.height - 1);
    // Longer than the 150ms a placeholder waits before it shows.
    await page.waitForTimeout(250);
    const picture = await page.screenshot({
      fullPage: state === undefined,
      animations: "disabled",
    });
    if (noise.length > 0) problems.push(`${file}: ${noise.join("; ")}`);
    const saved = Bun.file(join(SAVED, file));
    if (!(await saved.exists())) {
      if (update) {
        await Bun.write(saved, picture);
        count.saved += 1;
      } else problems.push(`${file}: no saved picture. Run \`bun run screenshots:update ${part}\``);
      return;
    }
    const before = PNG.sync.read(Buffer.from(await saved.arrayBuffer()));
    const after = PNG.sync.read(picture);
    let off = Number.POSITIVE_INFINITY;
    const sameSize = before.width === after.width && before.height === after.height;
    const diff = new PNG({ width: after.width, height: after.height });
    if (sameSize) {
      const { width, height } = after;
      off = pixelmatch(before.data, after.data, diff.data, width, height, {
        threshold: THRESHOLD,
      });
    }
    if (off <= ALLOWED) {
      count.same += 1;
    } else if (update) {
      await Bun.write(saved, picture);
      count.saved += 1;
    } else {
      const base = join(OUTPUT, file.replace(/\.png$/, ""));
      await Bun.write(`${base}.actual.png`, picture);
      if (sameSize) await Bun.write(`${base}.diff.png`, PNG.sync.write(diff));
      problems.push(
        sameSize
          ? `${file}: ${off} pixels changed. See ${base}.diff.png`
          : `${file}: was ${before.width}x${before.height}, is ${after.width}x${after.height}`,
      );
    }
  } finally {
    await close();
  }
}

try {
  await rm(OUTPUT, { recursive: true, force: true });
  await mkdir(SAVED, { recursive: true });
  const queue = [...shots];
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (let shot = queue.shift(); shot; shot = queue.shift()) await take(shot);
    }),
  );
  if (only.size === 0) {
    for await (const file of new Bun.Glob("**/*.png").scan(SAVED)) {
      if (kept.has(file)) continue;
      if (update) await rm(join(SAVED, file));
      else problems.push(`${file}: no gallery page draws this any more`);
    }
  }
} finally {
  await browser.close();
  await server.stop(true);
  await rm(folder, { recursive: true, force: true });
}

console.log(
  `${count.same} pictures match, ${count.saved} saved, ${count.waiting} wait for parts to be built.`,
);
if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
