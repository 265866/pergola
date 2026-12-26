import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Browser } from "playwright-core";
import { buildGallery, serveGallery } from "../../gallery/build";
import { launch } from "./harness";

let browser: Browser;
let server: Bun.Server<undefined>;
let folder: string;

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), "pergola-gallery-"));
  await buildGallery(folder);
  server = serveGallery(folder);
  browser = await launch();
});
afterAll(async () => {
  await browser?.close();
  await server?.stop(true);
  if (folder) await rm(folder, { recursive: true, force: true });
});

test("the controls change the part, the theme, the mode and the width", async () => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    colorScheme: "dark",
  });
  page.setDefaultTimeout(5000);
  const problems: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning") problems.push(message.text());
  });
  page.on("pageerror", (error) => problems.push(error.message));
  await page.goto(server.url.href);
  await page.getByRole("link", { name: "Button", exact: true }).click();
  const preview = page.locator("iframe");
  const part = page.frameLocator("iframe");
  const main = part.getByRole("button", { name: "Check now" }).first();
  await main.waitFor();

  await page.getByRole("button", { name: "Blue" }).click();
  const background = () => main.evaluate((element) => getComputedStyle(element).backgroundColor);
  await main.waitFor();
  expect(await background()).toBe("rgb(125, 177, 255)");

  await page.getByRole("button", { name: "Theme: System" }).click();
  await page.getByRole("button", { name: "Theme: Dark" }).click();
  await part.locator('html[data-pg-mode="light"]').waitFor();
  await main.waitFor();
  expect(await background()).toBe("rgb(31, 95, 191)");

  await page.getByRole("button", { name: "Phone width" }).click();
  expect(await preview.evaluate((element) => element.clientWidth)).toBe(390);
  expect(problems).toEqual([]);
  if (process.env.PERGOLA_SHOT) await page.screenshot({ path: process.env.PERGOLA_SHOT });
});
