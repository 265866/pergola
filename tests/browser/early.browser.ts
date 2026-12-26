import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { join } from "node:path";
import type { Browser, Page } from "playwright-core";
import { createElement, StrictMode } from "react";
import { renderToString } from "react-dom/server";
import { drawPage } from "../../page";
import { fields, type Told } from "../fixtures/drawn/fieldsApp";
import { launchEngine } from "./harness";

/** What somebody types or chooses in a page that a server drew, before the script that answers for it. */

const ROOT = join(import.meta.dir, "../..");
let browser: Browser;
const scripts: Record<string, string> = {};
const pages: Record<string, string> = {};

beforeAll(async () => {
  for (const mode of ["production", "development"]) {
    const built = await Bun.build({
      entrypoints: [join(ROOT, "tests/fixtures/drawn/fields.tsx")],
      target: "browser",
      define: { "process.env.NODE_ENV": JSON.stringify(mode) },
      jsx: { runtime: "automatic", development: false },
    });
    scripts[mode] = (await built.outputs[0]?.text()) ?? "";
  }
  const app = createElement(StrictMode, null, fields({ held: {}, sent: [], heard: [] }));
  const theme = { storageKey: "fields.theme" };
  const drawn = await drawPage({ app, title: "Sign in", scripts: ["/app.js"], theme });
  pages.drawPage = drawn.html;
  pages["its own server"] =
    `<!doctype html><title>a</title><div id="root">${renderToString(app)}</div><script type="module" src="/app.js"></script>`;
  browser = await launchEngine();
});
afterAll(async () => browser?.close());

/** The page without its script, and what lets the script come. */
async function early(from: string, { mode = "production", touch = false, hash = "" } = {}) {
  const context = await browser.newContext({
    colorScheme: "dark",
    hasTouch: touch,
    ...(touch ? { isMobile: true, viewport: { width: 390, height: 844 } } : {}),
  });
  const page = await context.newPage();
  const problems: string[] = [];
  page.on("console", (message) => {
    if (["error", "warning"].includes(message.type())) problems.push(message.text());
  });
  page.on("pageerror", (error) => problems.push(error.message));
  let send = () => {};
  const wanted = new Promise<void>((resolve) => {
    send = resolve;
  });
  await page.route("**/*", async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/app.js") {
      await wanted;
      return route.fulfill({ contentType: "text/javascript", body: scripts[mode] ?? "" });
    }
    if (pathname !== "/") return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ contentType: "text/html", body: pages[from] ?? "" });
  });
  await page.goto(`http://localhost/${hash}`, { waitUntil: "commit" });
  await page.getByLabel("Name").waitFor();
  const start = async () => {
    send();
    await page.waitForFunction(() => "told" in window);
    await page.waitForTimeout(150);
  };
  return { page, problems, start };
}
const told = (page: Page) =>
  page.evaluate(() => {
    const { held, sent, heard } = (window as unknown as { told: Told }).told;
    return { held, sent, heard };
  });

describe.each(["drawPage", "its own server"])("a page by %s takes over", (from) => {
  test("what was typed, which is then sent", async () => {
    const { page, problems, start } = await early(from, { mode: "development" });
    const name = page.getByLabel("Name");
    const token = page.getByLabel("Token");
    await name.fill("invented name");
    await token.pressSequentially("invented 11");
    await token.evaluate((node: HTMLInputElement) => node.setSelectionRange(3, 5));
    await start();
    expect((await told(page)).held).toMatchObject({ name: "invented name", secret: "invented 11" });
    const caret = (node: HTMLInputElement) => [node.selectionStart, node.selectionEnd];
    expect(await token.evaluate(caret)).toEqual([3, 5]);
    expect(await page.content()).not.toContain("invented 11");
    await token.press("Enter");
    await page.waitForFunction(() => (window as unknown as { told: Told }).told.sent.length > 0);
    expect((await told(page)).sent).toEqual([{ name: "invented name", secret: "invented 11" }]);
    expect([await name.inputValue(), await token.inputValue()]).toEqual([
      "invented name",
      "invented 11",
    ]);
    expect(problems).toEqual([]);
    await page.context().close();
  });

  test("a text that was taken out, and leaves what nobody touched", async () => {
    const { page, start } = await early(from);
    const before = await page.locator("input, select").evaluateAll((all) => all.length);
    await page.getByLabel("Name").fill("");
    await start();
    expect((await told(page)).held).toEqual({
      name: "",
      secret: "",
      size: "12",
      saved: "5",
      query: "",
      slow: "",
      tree: "oak",
      near: null,
      free: "",
      isOn: false,
      code: "abcdef",
    });
    expect((await told(page)).sent).toEqual([]);
    expect(await page.evaluate(() => localStorage.length)).toBe(0);
    expect(before).toBeGreaterThan(10);
    await page.context().close();
  });

  test("a text that the app refuses goes again", async () => {
    const { page, start } = await early(from);
    await page.getByLabel("Upper").fill("refused");
    await start();
    expect(await page.getByLabel("Upper").inputValue()).toBe("");
    await page.context().close();
  });

  test("numbers, and commits the one that was left", async () => {
    const { page, start } = await early(from);
    await page.getByLabel("Size").fill("12e");
    await page.getByLabel("Saved").fill("50");
    await page.getByLabel("Name").focus();
    await start();
    expect((await told(page)).held).toMatchObject({ size: "12e", saved: "50" });
    expect((await told(page)).sent).toEqual([50]);
    expect((await told(page)).heard.sort()).toEqual(["12e", "50"]);
    await page.getByText("Enter a number").waitFor();
    await page.context().close();
  });

  test("a number that was taken out, once", async () => {
    const { page, start } = await early(from);
    await page.getByLabel("Saved").fill("");
    await page.getByLabel("Name").focus();
    await start();
    const { held, sent, heard } = await told(page);
    expect([held.saved, sent, heard]).toEqual(["", [], [""]]);
    await page.context().close();
  });

  test("a number that is still being typed, without a commit", async () => {
    const { page, start } = await early(from);
    await page.getByLabel("Saved").fill("50");
    await start();
    expect((await told(page)).sent).toEqual([]);
    expect(await page.getByLabel("Saved").inputValue()).toBe("50");
    await page.getByLabel("Saved").press("Tab");
    expect((await told(page)).sent).toEqual([50]);
    await page.context().close();
  });

  test("searches", async () => {
    const { page, start } = await early(from);
    await page.getByLabel("Search", { exact: true }).fill("oak");
    await page.getByLabel("Slow search").fill("beech");
    await start();
    expect((await told(page)).held).toMatchObject({ query: "oak", slow: "beech" });
    await page.getByLabel("Search", { exact: true }).focus();
    await page.keyboard.press("End");
    await page.keyboard.type("s");
    expect((await told(page)).held).toMatchObject({ query: "oaks" });
    await page.context().close();
  });

  test("a choice in the browser's own list", async () => {
    for (const touch of [true, false]) {
      const { page, start } = await early(from, { touch });
      await page.getByLabel("Tree").selectOption("birch");
      await start();
      expect((await told(page)).held).toMatchObject({ tree: "birch" });
      const tree = page.getByLabel("Tree");
      if (touch) expect(await tree.inputValue()).toBe("birch");
      else expect(await tree.textContent()).toContain("Birch");
      await page.context().close();
    }
  });

  test("the start of a choice from a list", async () => {
    const { page, start } = await early(from);
    const near = page.getByRole("combobox", { name: "Near" });
    await near.pressSequentially("be");
    await start();
    expect(await near.inputValue()).toBe("be");
    expect(await page.getByRole("option").allTextContents()).toEqual(["Beech"]);
    await near.press("Enter");
    expect((await told(page)).held).toMatchObject({ near: "beech" });
    await page.context().close();
  });

  test("a list's field that was left shows its choice again", async () => {
    const { page, start } = await early(from);
    const near = page.getByRole("combobox", { name: "Near" });
    await near.pressSequentially("be");
    await page.getByLabel("Name").focus();
    await start();
    expect(await near.inputValue()).toBe("");
    expect(await page.getByRole("listbox").count()).toBe(0);
    await page.context().close();
  });

  test("free text with its suggestions", async () => {
    const { page, start } = await early(from);
    const free = page.getByRole("combobox", { name: "Free" });
    await free.pressSequentially("bi");
    await start();
    expect((await told(page)).held).toMatchObject({ free: "bi" });
    expect(await page.getByRole("option").allTextContents()).toEqual(["Birch"]);
    await page.context().close();
  });

  test("a choice of the theme", async () => {
    const { page, start } = await early(from);
    await page.getByRole("radio", { name: "Light" }).check({ force: true });
    await start();
    expect(await page.getByRole("radio", { name: "Light" }).isChecked()).toBe(true);
    expect(await page.evaluate(() => localStorage.getItem("fields.theme"))).toBe("light");
    await page.context().close();
  });

  test("a switch, which shows nothing until it works", async () => {
    const { page, start } = await early(from);
    const on = page.getByRole("switch", { name: "On" });
    await on.click();
    expect(await on.getAttribute("aria-checked")).toBe("false");
    await start();
    expect((await told(page)).held).toMatchObject({ isOn: false });
    await on.click();
    expect((await told(page)).held).toMatchObject({ isOn: true });
    await page.context().close();
  });
});

describe.each(["", "#fresh"])("a field that turns into a password%s", (hash) => {
  const turn = (page: Page) =>
    page.evaluate(() => (window as unknown as { told: Told }).told.turn?.());
  const state = (page: Page) =>
    page.getByLabel("Code").evaluate((node: HTMLInputElement) => ({
      type: node.type,
      value: node.value,
      caret: [node.selectionStart, node.selectionEnd],
      hasFocus: node === document.activeElement,
    }));

  test("and back keeps its text and its caret, and writes neither into the HTML", async () => {
    const { page, problems, start } = await early("drawPage", { mode: "development", hash });
    await start();
    const code = page.getByLabel("Code");
    await code.focus();
    await code.evaluate((node: HTMLInputElement) => node.setSelectionRange(3, 3));
    const now = { value: "abcdef", caret: [3, 3], hasFocus: true };
    expect(await state(page)).toEqual({ ...now, type: "text" });
    await turn(page);
    expect(await state(page)).toEqual({ ...now, type: "password" });
    expect(await page.content()).not.toContain("abcdef");
    await page.keyboard.type("XY");
    const typed = { value: "abcXYdef", caret: [5, 5], hasFocus: true };
    expect(await state(page)).toEqual({ ...typed, type: "password" });
    await turn(page);
    expect(await state(page)).toEqual({ ...typed, type: "text" });
    await page.keyboard.type("Z");
    expect((await told(page)).held).toMatchObject({ code: "abcXYZdef" });
    await turn(page);
    expect(await state(page)).toMatchObject({ value: "abcXYZdef", caret: [6, 6] });
    const html = await page.content();
    for (const part of ["abcdef", "XY"]) expect(html).not.toContain(part);
    expect(problems.filter((problem) => !problem.includes("hydrat"))).toEqual([]);
    await page.context().close();
  });

  test("while it is empty holds what is typed then", async () => {
    const { page, start } = await early("drawPage", { hash });
    await start();
    const code = page.getByLabel("Code");
    await code.fill("");
    await turn(page);
    await code.pressSequentially("invented 11");
    expect(await code.getAttribute("value")).toBeNull();
    expect((await told(page)).held).toMatchObject({ code: "invented 11" });
    await page.context().close();
  });
});
