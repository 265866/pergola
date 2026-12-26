import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type Browser, chromium, type Page } from "playwright-core";
import { buildGallery, serveGallery } from "../../gallery/build";
import { galleryPages } from "./harness";

const open = galleryPages();

describe("copying", () => {
  /** A name that is not localhost, so the browser treats plain HTTP as it does on a real network. */
  const HOST = "gallery.test";
  let browser: Browser;
  let server: Bun.Server<undefined>;
  let folder: string;
  beforeAll(async () => {
    folder = await mkdtemp(join(tmpdir(), "pergola-hooks-"));
    await buildGallery(folder);
    server = serveGallery(folder);
    const executablePath = process.env.PERGOLA_CHROMIUM;
    browser = await chromium.launch({
      ...(executablePath ? { executablePath } : {}),
      args: [`--host-resolver-rules=MAP ${HOST} 127.0.0.1`],
    });
  });
  afterAll(async () => {
    await browser?.close();
    await server?.stop(true);
    if (folder) await rm(folder, { recursive: true, force: true });
  });

  async function visit(host: string, script?: () => void): Promise<Page> {
    const context = await browser.newContext();
    context.setDefaultTimeout(5000);
    if (host !== HOST) await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const page = await context.newPage();
    if (script) await page.addInitScript(script);
    await page.goto(`http://${host}:${server.port}/frame.html?part=useClipboard`);
    await page.getByRole("button", { name: "Copy", exact: true }).waitFor();
    return page;
  }
  /** Pastes as a person does, because a page on plain HTTP cannot read the clipboard. */
  async function pasted(page: Page): Promise<string> {
    const field = page.getByLabel("Paste here");
    await field.fill("");
    await field.press("ControlOrMeta+v");
    return field.inputValue();
  }
  const shows = (page: Page, state: string) =>
    page.getByText(`State: ${state}`).first().waitFor({ timeout: 3000 });

  /** Safari's rule: no copy event while nothing is selected. */
  const likeSafari = () => {
    const command = document.execCommand.bind(document);
    document.execCommand = (name: string) =>
      name === "copy" && document.getSelection()?.isCollapsed !== false ? false : command(name);
  };

  test("with the clipboard API", async () => {
    const page = await visit("localhost");
    expect(await page.evaluate(() => window.isSecureContext)).toBe(true);
    await page.getByRole("button", { name: "Copy", exact: true }).click();
    await shows(page, "copied");
    expect(await pasted(page)).toBe("example/tools  v2\n");
    await page.getByRole("button", { name: "takes a moment" }).click();
    await shows(page, "copied");
    expect(await pasted(page)).toBe("example/tools  v2\nlater");
  });

  test.each([
    ["on plain HTTP", undefined],
    ["on plain HTTP, where nothing selected means no event", likeSafari],
  ])("%s", async (_, script) => {
    const page = await visit(HOST, script);
    expect(await page.evaluate(() => [window.isSecureContext, "clipboard" in navigator])).toEqual([
      false,
      false,
    ]);
    const button = page.getByRole("button", { name: "Copy", exact: true });
    await button.focus();
    await page.keyboard.press("Enter");
    await shows(page, "copied");
    expect(await button.evaluate((element) => element === document.activeElement)).toBe(true);
    expect(await pasted(page)).toBe("example/tools  v2\n");

    await page.getByRole("button", { name: "takes a moment" }).click();
    await shows(page, "copied");
    expect(await pasted(page)).toBe("example/tools  v2\nlater");

    await page.getByRole("button", { name: "Open a dialog" }).click();
    const inside = page.getByRole("button", { name: "Copy in the dialog" });
    await inside.click();
    await page.getByRole("dialog").getByText("State: copied").waitFor();
    expect(await inside.evaluate((element) => element === document.activeElement)).toBe(true);
    await page.keyboard.press("Escape");
    expect(await pasted(page)).toBe("from the dialog");
    expect(await page.locator("span.pg-sr-only", { hasText: /^\.$/ }).count()).toBe(0);
  });

  test("keeps the text that was selected", async () => {
    const page = await visit(HOST, likeSafari);
    const field = page.getByLabel("Paste here");
    await field.fill("one two three");
    const kept = await page.evaluate(() => {
      const area = document.querySelector("textarea");
      area?.focus();
      area?.setSelectionRange(4, 7);
      const copy = [...document.querySelectorAll("button")].find(
        (button) => button.textContent === "Copy",
      );
      copy?.click();
      return [document.activeElement === area, area?.selectionStart, area?.selectionEnd];
    });
    expect(kept).toEqual([true, 4, 7]);
  });

  test("says that it failed when the browser refuses", async () => {
    const page = await visit(HOST, () => {
      document.execCommand = () => false;
    });
    await page.getByRole("button", { name: "Copy", exact: true }).click();
    await shows(page, "failed");
  });
});

describe("times", () => {
  const right = (page: Page, state: string) =>
    page
      .locator(`[data-state="${state}"] .pg-icon`)
      .evaluateAll((icons) => icons.map((icon) => Math.round(icon.getBoundingClientRect().left)));

  test.each([1280, 320])("nothing beside a stamp moves as it counts, at %dpx", async (width) => {
    const { page, problems } = await open({ part: "UpdatedAgo", width });
    const places = await right(page, "What stands beside it does not move as it counts");
    expect(places).toHaveLength(4);
    expect(new Set(places).size).toBe(1);
    expect(problems).toEqual([]);
  });

  test("how often it refreshes leaves on a phone, with its room", async () => {
    const measure = async (width: number) => {
      const { page } = await open({ part: "UpdatedAgo", width });
      const stamp = page.locator('[data-state^="Fresh"] .pg-updated');
      return { text: await stamp.innerText(), width: (await stamp.boundingBox())?.width ?? 0 };
    };
    const [wide, narrow] = [await measure(1280), await measure(390)];
    expect(wide.text).toBe("updated 8 s ago · every 15 s");
    expect(narrow.text).toBe("updated 8 s ago");
    expect(narrow.width).toBeLessThan(wide.width - 40);
  });
});

test.each(["RelativeTime", "UpdatedAgo", "Countdown", "format", "usePoll", "useShortcuts"])(
  "%s fits a 320px page, long words included",
  async (part) => {
    const { page } = await open({ part, width: 320, theme: "pink" });
    const over = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(over).toBeLessThanOrEqual(0);
  },
);

test("a shortcut waits while a person types", async () => {
  const { page } = await open({ part: "useShortcuts" });
  const last = page.getByText("Last one pressed");
  await page.keyboard.press("j");
  expect(await last.innerText()).toBe("Last one pressed: Next row.");
  await page.keyboard.press("g");
  await page.keyboard.press("o");
  expect(await last.innerText()).toBe("Last one pressed: Go to Overview.");
  await page.getByRole("textbox").focus();
  await page.keyboard.type("jk?");
  expect(await page.getByRole("textbox").inputValue()).toBe("jk?");
  expect(await last.innerText()).toBe("Last one pressed: Go to Overview.");
  await page.keyboard.press("Control+k");
  expect(await last.innerText()).toBe("Last one pressed: Search.");
  await page.getByRole("checkbox").check();
  await page.keyboard.press("j");
  expect(await last.innerText()).toBe("Last one pressed: Search.");
});

test("closing the tab asks only while something is unsaved", async () => {
  const { page } = await open({ part: "useUnsavedGuard" });
  const asked: string[] = [];
  page.on("dialog", (dialog) => {
    asked.push(dialog.type());
    void dialog.accept();
  });
  const only = page.locator('[data-state="Forms, drafts and leaving"]');
  await only.getByRole("button", { name: "Unsaved note" }).click();
  await page.reload();
  expect(asked).toEqual(["beforeunload"]);
  await only.getByRole("button", { name: "Unsaved note" }).click();
  await only.getByRole("button", { name: "Unsaved note" }).click();
  await page.reload();
  expect(asked).toHaveLength(1);
  await only.getByRole("button", { name: "Unsaved note" }).click();
  await only.getByRole("button", { name: "Save and leave" }).click();
  await only.getByText("Answer: may leave").waitFor();
  await page.reload();
  expect(asked).toHaveLength(1);
});

test("two parts share each read", async () => {
  const { page, problems } = await open({ part: "usePoll" });
  await page.getByText("Answer 1 here and 1 there, after 1 read.").waitFor();
  await page.getByRole("button", { name: "Read again" }).click();
  await page.getByText("Answer 2 here and 2 there, after 2 reads.").waitFor();
  expect(problems).toEqual([]);
});
