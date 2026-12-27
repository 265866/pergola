import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type Browser, chromium, type Locator, type Page } from "playwright-core";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { buildGallery, serveGallery } from "../../gallery/build";
import { FormField, type FormFieldProps } from "../../src/controls/FormField";
import { TextField, type TextFieldProps } from "../../src/controls/TextField";
import { galleryPages, launch } from "./harness";

const open = galleryPages();

const PHONE = { width: 390, height: 844 };

const box = async (locator: Locator) => {
  const found = await locator.first().boundingBox();
  if (!found) throw new Error("It is not drawn");
  return found;
};

const right = ({ x, width }: { x: number; width: number }) => x + width;

/** What has focus, as a person would name it. */
const focus = (page: Page) =>
  page.evaluate(() => {
    const { activeElement } = document;
    if (!activeElement || activeElement === document.body) return "nothing";
    if (activeElement.id === "pg-main") return activeElement.id;
    const name = activeElement.getAttribute("aria-label") ?? activeElement.textContent?.trim();
    return name || activeElement.tagName;
  });

/** Waits for focus to arrive. */
const focusBecomes = async (page: Page, expected: string) => {
  const until = Date.now() + 2000;
  let now = await focus(page);
  while (now !== expected && Date.now() < until) {
    await page.waitForTimeout(20);
    now = await focus(page);
  }
  expect(now).toBe(expected);
};

const inside = (page: Page, selector: string) =>
  page.evaluate((one) => document.activeElement?.closest(one) !== null, selector);

const dialog = (page: Page, name = "New key") => page.getByRole("dialog", { name, exact: true });
const question = (page: Page) => page.getByRole("alertdialog");
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const gone = (locator: Locator) => locator.waitFor({ state: "detached" });

const stacked = async (options: object = {}) => {
  const { page, problems } = await open({ part: "Dialog", state: "Opened by hand", ...options });
  await button(page, "New key").click();
  await dialog(page).waitFor();
  await page.waitForFunction(() => document.activeElement?.closest(".pg-dialog") !== null);
  return { page, problems };
};

describe("a dialog", () => {
  test("takes focus itself, holds Tab inside, and gives focus back", async () => {
    const { page, problems } = await stacked();
    expect(await page.evaluate(() => document.activeElement?.getAttribute("role"))).toBe("dialog");
    for (let press = 0; press < 30; press += 1) {
      await page.keyboard.press(press < 15 ? "Tab" : "Shift+Tab");
      expect(await inside(page, ".pg-dialog-portal")).toBe(true);
    }
    await page.keyboard.press("Escape");
    await focusBecomes(page, "New key");
    await gone(dialog(page));
    expect(problems).toEqual([]);
  });

  test("does not close on an outside press, and keeps focus", async () => {
    const { page } = await stacked();
    await page.mouse.click(20, 20);
    await page.waitForTimeout(100);
    expect(await dialog(page).isVisible()).toBe(true);
    expect(await inside(page, ".pg-dialog")).toBe(true);
  });

  test("stays when the app refuses to close it", async () => {
    const { page } = await stacked();
    await page.getByRole("switch", { name: "Refuse to close" }).click();
    await page.keyboard.press("Escape");
    await dialog(page).getByRole("button", { name: "Close" }).click();
    await page.waitForTimeout(300);
    expect(await dialog(page).isVisible()).toBe(true);
    await page.getByRole("switch", { name: "Refuse to close" }).click();
    await page.keyboard.press("Escape");
    await gone(dialog(page));
  });

  test("busy, it ignores Escape and its close button", async () => {
    const { page } = await open({ part: "Dialog", state: "Busy, with long content" });
    const notes = dialog(page, "Release notes");
    await notes.waitFor();
    await page.keyboard.press("Escape");
    const close = notes.getByRole("button", { name: "Close" });
    expect(await close.getAttribute("aria-disabled")).toBe("true");
    await close.click({ force: true });
    expect(await notes.isVisible()).toBe(true);
  });

  test("its title and buttons stay while the keyboard scrolls the body", async () => {
    const { page } = await open({ part: "Dialog", state: "Busy, with long content", height: 500 });
    const body = page.locator(".pg-dialog-body");
    await page.locator('.pg-dialog-body[tabindex="0"]').waitFor();
    await body.focus();
    await page.keyboard.press("End");
    await page.waitForFunction(
      () => (document.querySelector(".pg-dialog-body")?.scrollTop ?? 0) > 50,
    );
    const frame = await box(page.locator(".pg-dialog"));
    const title = await box(page.locator(".pg-dialog-title"));
    const footer = await box(page.locator(".pg-dialog-footer"));
    expect(title.y).toBeGreaterThan(frame.y);
    expect(footer.y + footer.height).toBeLessThanOrEqual(frame.y + frame.height + 1);
    expect(frame.height).toBeLessThanOrEqual(500 * 0.85 + 1);
  });

  test("on a phone it is a sheet at the bottom, with the main button on top", async () => {
    const { page } = await open({ part: "Dialog", state: "Open", ...PHONE });
    const sheet = page.locator(".pg-dialog");
    await sheet.waitFor();
    await page.waitForTimeout(100);
    const frame = await box(sheet);
    expect({ x: frame.x, width: frame.width, bottom: frame.y + frame.height }).toEqual({
      x: 0,
      width: 390,
      bottom: 844,
    });
    const main = await box(button(page, "Create key"));
    const cancel = await box(button(page, "Cancel"));
    expect(main.y).toBeLessThan(cancel.y);
    expect(main.width).toBe(cancel.width);
    expect(main.height).toBeGreaterThanOrEqual(44);
  });
});

describe("things on top of a dialog", () => {
  test("Escape closes only the top one, each time", async () => {
    const { page, problems } = await stacked();
    await button(page, "Delete staging").click();
    await question(page).waitFor();
    await focusBecomes(page, "Cancel");
    await page.keyboard.press("Escape");
    await focusBecomes(page, "Delete staging");
    await gone(question(page));
    expect(await dialog(page).isVisible()).toBe(true);
    await page.keyboard.press("Escape");
    await gone(dialog(page));
    await focusBecomes(page, "New key");
    expect(problems).toEqual([]);
  });

  test("Escape held for both does not close both", async () => {
    const { page } = await stacked();
    await button(page, "Delete staging").click();
    await question(page).waitFor();
    // Focus on nothing sends the key straight to the document, which every layer listens to.
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    await page.keyboard.press("Escape");
    await gone(question(page));
    await page.waitForTimeout(300);
    expect(await dialog(page).isVisible()).toBe(true);
  });

  test("a select opens over it, and Escape closes the list first", async () => {
    const { page, problems } = await stacked();
    const select = dialog(page).getByRole("combobox", { name: "Replace it" });
    await select.focus();
    await page.keyboard.press("Enter");
    const list = page.getByRole("listbox");
    await list.waitFor();
    const { x, y, width, height } = await box(list);
    const onTop = await page.evaluate(
      ([left = 0, top = 0]) =>
        document.elementFromPoint(left, top)?.closest('[role="listbox"]') !== null,
      [x + width / 2, y + height / 2],
    );
    expect(onTop).toBe(true);
    await page.keyboard.press("Escape");
    await list.waitFor({ state: "hidden" });
    expect(await dialog(page).isVisible()).toBe(true);
    await page.waitForFunction(() => document.activeElement?.closest(".pg-dialog") !== null);
    expect(await select.evaluate((element) => element === document.activeElement)).toBe(true);
    await page.keyboard.press("ArrowDown");
    await page.waitForFunction(() => document.activeElement?.closest('[role="listbox"]') !== null);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await list.waitFor({ state: "hidden" });
    expect(await select.textContent()).toContain("Every month");
    expect(problems).toEqual([]);
  });

  test("the first Escape in a number field is for the number", async () => {
    const { page } = await stacked();
    const field = dialog(page).getByRole("spinbutton", { name: "Keep it for" });
    await field.fill("12e");
    await page.keyboard.press("Escape");
    expect(await field.inputValue()).toBe("30");
    expect(await dialog(page).isVisible()).toBe(true);
    await page.keyboard.press("Escape");
    await gone(dialog(page));
  });

  test("a toast is above it, can be pressed and reached, and never closes it", async () => {
    const { page, problems } = await stacked();
    await button(page, "Create key").click();
    const toast = page.getByRole("alert").filter({ hasText: "Could not save" });
    await toast.waitFor();
    expect(
      await page.locator('.pg-toasts[aria-hidden], [aria-hidden="true"] .pg-toasts').count(),
    ).toBe(0);

    await page.keyboard.press("F6");
    expect(await inside(page, ".pg-toast")).toBe(true);
    await page.keyboard.press("Tab");
    expect(await focus(page)).toBe("Try again");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await focusBecomes(page, "Create key");

    await page.keyboard.press("F6");
    await page.keyboard.press("Escape");
    await gone(toast);
    await focusBecomes(page, "Create key");
    expect(await dialog(page).isVisible()).toBe(true);

    await page.keyboard.press("Enter");
    await toast.waitFor();
    // It moves up into the place of the last one, and takes a press of the mouse once it has stood still after that.
    await page.waitForTimeout(900);
    await toast.getByRole("button", { name: "Dismiss" }).click();
    await gone(toast);
    expect(await dialog(page).isVisible()).toBe(true);
    expect(await inside(page, ".pg-dialog")).toBe(true);
    expect(problems).toEqual([]);
  });

  test("toasts never cover the buttons of a dialog", async () => {
    for (const size of [{ width: 800, height: 480 }, { width: 1280, height: 520 }, PHONE]) {
      const { page } = await stacked(size);
      for (let count = 0; count < 3; count += 1) await button(page, "Create key").click();
      await page.waitForTimeout(100);
      const footer = await box(page.locator(".pg-dialog-footer"));
      const toasts = await box(page.locator(".pg-toasts"));
      const apart =
        footer.y + footer.height <= toasts.y ||
        toasts.y + toasts.height <= footer.y ||
        footer.x + footer.width <= toasts.x;
      expect({ size, apart }).toEqual({ size, apart: true });
    }
  });
});

test("a dialog fades in and out, and a closed one leaves nothing behind", async () => {
  const { page, problems } = await open({ part: "Dialog", state: "Opened by hand" });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const parts = page.locator(".pg-dialog-portal, .pg-dialog");
  expect(await parts.count()).toBe(0);
  const moving = () =>
    page.evaluate(() =>
      document
        .getAnimations()
        .map((one) => (one as CSSTransition).transitionProperty)
        .filter((name, index, all) => all.indexOf(name) === index)
        .sort(),
    );
  await button(page, "New key").click();
  await dialog(page).waitFor();
  expect(await moving()).toEqual(expect.arrayContaining(["opacity", "transform"]));
  await page.waitForFunction(() => document.getAnimations().length === 0);
  await page.keyboard.press("Escape");
  expect(await moving()).toEqual(expect.arrayContaining(["opacity", "transform"]));
  await gone(dialog(page));
  expect(await parts.count()).toBe(0);
  await focusBecomes(page, "New key");
  await button(page, "New key").click();
  await dialog(page).waitFor();
  expect(problems).toEqual([]);
});

describe("focus after a dialog", () => {
  test("goes to the content when the button that opened it was removed with it", async () => {
    const { page } = await open({ part: "Dialog", state: "Opened by hand" });
    await button(page, "Edit staging").click();
    await dialog(page).waitFor();
    await button(page, "Delete staging").click();
    await question(page).waitFor();
    await button(page, "Delete key").click();
    await gone(dialog(page));
    await gone(question(page));
    await focusBecomes(page, "pg-main");
  });

  test("goes back to the menu's button, and to the content when its row goes later", async () => {
    const { page, problems } = await open({ part: "Menu", state: "Opens a dialog" });
    const trigger = button(page, "Actions for example/tools");
    await trigger.focus();
    await page.keyboard.press("Enter");
    await page.getByRole("menu").waitFor();
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await question(page).waitFor();
    await gone(page.getByRole("menu"));
    await focusBecomes(page, "Cancel");
    await page.keyboard.press("Enter");
    await gone(question(page));
    await focusBecomes(page, "Actions for example/tools");

    await page.keyboard.press("Enter");
    await page.getByRole("menuitem", { name: "Delete" }).click();
    await question(page).getByRole("button", { name: "Delete item" }).click();
    await gone(trigger);
    await focusBecomes(page, "pg-main");
    expect(problems).toEqual([]);
  });
});

describe("a question", () => {
  test("starts on Cancel, and the Enter key that opened it answers nothing", async () => {
    const { page } = await open({
      part: "ConfirmDialog",
      state: "Asked from code, and failing once",
    });
    await button(page, "Delete staging").focus();
    for (let repeat = 0; repeat < 8; repeat += 1) {
      await page.keyboard.down("Enter");
      await page.waitForTimeout(30);
    }
    await page.keyboard.up("Enter");
    expect(await question(page).isVisible()).toBe(true);
    await focusBecomes(page, "Cancel");
  });

  test("stays busy, shows what failed, and works the second time", async () => {
    const { page, problems } = await open({
      part: "ConfirmDialog",
      state: "Asked from code, and failing once",
    });
    await button(page, "Delete staging").click();
    const action = button(page, "Delete key");
    await action.click();
    await page.locator('.pg-dialog[aria-busy="true"]').waitFor();
    await page.keyboard.press("Escape");
    await page.mouse.click(5, 5);
    await question(page).getByText("The server did not answer.").waitFor();
    expect(await action.evaluate((element) => element === document.activeElement)).toBe(true);
    await action.click();
    await page.getByText("Deleted").waitFor();
    await gone(question(page));
    await focusBecomes(page, "Delete staging");
    expect(problems).toEqual([]);
  });

  test("a press outside cancels it", async () => {
    const { page } = await open({
      part: "ConfirmDialog",
      state: "Asked from code, and failing once",
    });
    await button(page, "Delete staging").click();
    await question(page).waitFor();
    await page.mouse.click(5, 5);
    await page.getByText("Kept").waitFor();
  });
});

describe("a menu", () => {
  test("the keyboard reaches a blocked item, which says why and does nothing", async () => {
    const { page } = await open({ part: "Menu" });
    await button(page, "Actions for example/tools").focus();
    await page.keyboard.press("ArrowDown");
    await page.getByRole("menu").waitFor();
    await page.keyboard.type("che");
    const blocked = page.getByRole("menuitem", { name: "Check now", exact: true });
    await page.waitForFunction(
      () => document.activeElement?.textContent?.startsWith("Check now") === true,
    );
    expect(await blocked.getAttribute("aria-disabled")).toBe("true");
    expect(await page.getByText("A check is already running").isVisible()).toBe(true);
    await page.keyboard.press("Enter");
    expect(await page.getByRole("menu").isVisible()).toBe(true);
    await page.keyboard.press("End");
    expect(await focus(page)).toBe("Delete");
    await page.keyboard.press("Escape");
    await focusBecomes(page, "Actions for example/tools");
  });

  test("on a phone it is a sheet with 48px rows", async () => {
    const { page } = await open({ part: "Menu", state: "Open", ...PHONE });
    const menu = page.getByRole("menu");
    await menu.waitFor();
    await page.waitForTimeout(100);
    const frame = await box(menu);
    expect({ x: frame.x, width: frame.width, bottom: frame.y + frame.height }).toEqual({
      x: 0,
      width: 390,
      bottom: 844,
    });
    for (const item of await page.getByRole("menuitem").all()) {
      expect((await box(item)).height).toBeGreaterThanOrEqual(48);
    }
    await page.touchscreen.tap(200, 100);
    await gone(menu);
  });
});

describe("lists that open beside a control", () => {
  const actions = "Actions for example/tools";

  test("one press of the mouse opens a menu, moves to an item and chooses it", async () => {
    const { page } = await open({ part: "Menu", state: "Opens a dialog" });
    const from = await box(button(page, actions));
    await page.mouse.move(from.x + 5, from.y + 5);
    await page.mouse.down();
    const item = page.getByRole("menuitem", { name: "Delete" });
    const to = await box(item);
    await page.waitForTimeout(250);
    await page.mouse.move(to.x + 20, to.y + 8, { steps: 4 });
    expect(await focus(page)).toBe("Delete");
    await page.mouse.up();
    await question(page).waitFor();
  });

  test("a quick click leaves the menu open, and a second one closes it", async () => {
    const { page } = await open({ part: "Menu" });
    const trigger = await box(button(page, actions));
    await page.mouse.click(trigger.x + 5, trigger.y + 5);
    await page.getByRole("menu").waitFor();
    await page.mouse.click(trigger.x + 5, trigger.y + 5);
    await gone(page.getByRole("menu"));
    await focusBecomes(page, actions);
  });

  test("Tab leaves a menu for what is after its button", async () => {
    const { page } = await open({ part: "Menu" });
    await button(page, actions).focus();
    await page.keyboard.press("ArrowUp");
    expect(await focus(page)).toBe("Delete");
    await page.keyboard.press("Tab");
    await gone(page.getByRole("menu"));
    await focusBecomes(page, "Actions");
  });

  test("a held Enter opens a menu and presses nothing in it", async () => {
    const { page } = await open({ part: "Menu", state: "Opens a dialog" });
    await button(page, "Actions for example/emulator").focus();
    for (let repeat = 0; repeat < 6; repeat += 1) await page.keyboard.down("Enter");
    await page.keyboard.up("Enter");
    expect(await page.getByRole("menu").isVisible()).toBe(true);
    expect(await question(page).count()).toBe(0);
  });

  test("letters choose in a closed select, and pass over a blocked option", async () => {
    const { page } = await open({ part: "Select" });
    const select = page.locator('[data-state="Chosen"]').getByRole("combobox");
    await select.focus();
    await page.keyboard.press("e");
    expect(await select.textContent()).toContain("Every day");
    await page.waitForTimeout(800);
    await page.keyboard.press("a");
    expect(await select.textContent()).toContain("Every day");
    await page.waitForTimeout(800);
    await page.keyboard.type("once a");
    expect(await select.textContent()).toContain("Once a month");
    expect(await page.getByRole("listbox").count()).toBe(0);
  });

  test("stays beside its control when the page scrolls, in a page read from the right too", async () => {
    const { page } = await open({ part: "Combobox", height: 500 });
    for (const direction of ["ltr", "rtl"]) {
      await page.evaluate((dir) => {
        document.documentElement.dir = dir;
        scrollTo(0, 0);
      }, direction);
      const trigger = page.locator('[data-state="Picks from a list"]').getByRole("combobox");
      await trigger.click();
      const popup = page.locator(".pg-combobox-popup");
      await popup.waitFor();
      for (const scrolled of [0, 24]) {
        await page.evaluate((top) => scrollTo(0, top), scrolled);
        await page.waitForTimeout(50);
        const [list, control] = [await box(popup), await box(trigger)];
        expect(Math.abs(list.y - control.y - control.height - 4)).toBeLessThan(1);
        const [near, far] =
          direction === "ltr" ? [list.x, control.x] : [right(list), right(control)];
        expect(Math.abs(near - far)).toBeLessThan(1);
      }
      await page.keyboard.press("Escape");
      await gone(popup);
    }
  });

  test("a dialog hides the page from screen readers, and leaves it as it was", async () => {
    const { page } = await stacked();
    const hidden = () =>
      page.evaluate(() => [...document.querySelectorAll('[aria-hidden="true"]:not(svg)')].length);
    const main = page.locator("#pg-main");
    const covers = () =>
      main.evaluate((element) => element.closest('[aria-hidden="true"]') !== null);
    expect(await covers()).toBe(true);
    const under = await hidden();
    await button(page, "Delete staging").click();
    await question(page).waitFor();
    expect(await dialog(page).count()).toBe(0);
    await page.keyboard.press("Escape");
    await gone(question(page));
    expect(await hidden()).toBe(under);
    await page.keyboard.press("Escape");
    await gone(page.locator(".pg-dialog"));
    expect(await covers()).toBe(false);
  });

  test("focus that a script sends behind a dialog comes back", async () => {
    const { page } = await stacked();
    await page.evaluate(() => document.querySelector<HTMLElement>("#pg-main button")?.focus());
    expect(await inside(page, ".pg-dialog")).toBe(true);
  });
});

describe("what a screen reader is told of a dialog", () => {
  const modal = (page: Page, role = "dialog") =>
    page.locator(`[role="${role}"]`).last().getAttribute("aria-modal");

  test("it is modal, except while a menu or a toast outside it can be reached", async () => {
    const { page } = await open({ part: "Dialog", state: "Opened by hand" });
    await button(page, "New key").click();
    await dialog(page).waitFor();
    expect(await modal(page)).toBe("true");
    const select = dialog(page).getByRole("combobox").first();
    await select.click();
    await page.getByRole("listbox").waitFor();
    expect(await modal(page)).toBeNull();
    await page.keyboard.press("Escape");
    await gone(page.getByRole("listbox"));
    expect(await modal(page)).toBe("true");
    await button(page, "Delete staging").click();
    await question(page).waitFor();
    expect(await modal(page, "alertdialog")).toBe("true");
    await page.keyboard.press("Escape");
    await gone(question(page));
    expect(await modal(page)).toBe("true");
    await button(page, "Create key").click();
    await page.locator(".pg-toast").waitFor();
    expect(await modal(page)).toBeNull();
    await page.waitForTimeout(450);
    await page.locator(".pg-toast-close").first().click();
    await gone(page.locator(".pg-toast"));
    expect(await modal(page)).toBe("true");
  });

  test("a question is read with its text and its warning", async () => {
    const { page } = await open({
      part: "ConfirmDialog",
      state: "Danger, with facts",
    });
    await question(page).waitFor();
    const read = await question(page).evaluate((element) =>
      (element.getAttribute("aria-describedby") ?? "")
        .split(" ")
        .map((id) => document.getElementById(id)?.textContent),
    );
    expect(read).toEqual([
      "Anything that uses it stops working at once.",
      "This cannot be undone.",
    ]);
  });
});

test("focus moves on when the button it went back to is disabled", async () => {
  const { page } = await stacked();
  await page.keyboard.press("Escape");
  await focusBecomes(page, "New key");
  await button(page, "New key").evaluate((element) => {
    (element as HTMLButtonElement).disabled = true;
  });
  await focusBecomes(page, "pg-main");
});

test("a menu whose button has gone leaves focus in the content", async () => {
  const { page } = await open({ part: "Menu", state: "Opens a dialog" });
  const trigger = button(page, "Actions for example/emulator");
  await trigger.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("menu").waitFor();
  await trigger.evaluate((element) => {
    (element as HTMLButtonElement).disabled = true;
  });
  await page.keyboard.press("Escape");
  await gone(page.getByRole("menu"));
  expect(await focus(page)).not.toBe("nothing");
});

test("a list stays with a control that glides away, and then nothing runs", async () => {
  const { page } = await open({ part: "Menu", state: "Opens a dialog" });
  await page.evaluate(() => {
    const { observe } = IntersectionObserver.prototype;
    Object.assign(window, { watched: 0 });
    IntersectionObserver.prototype.observe = function (element) {
      (window as unknown as { watched: number }).watched += 1;
      observe.call(this, element);
    };
  });
  const watched = () => page.evaluate(() => (window as unknown as { watched: number }).watched);
  const trigger = button(page, "Actions for example/emulator");
  await trigger.click();
  await page.getByRole("menu").waitFor();
  await trigger.evaluate(async (element) => {
    const to = [{ translate: "0 0" }, { translate: "240px 90px" }];
    await element.animate(to, { duration: 400, fill: "forwards" }).finished;
  });
  await page.waitForTimeout(100);
  const [list, control] = [await box(page.locator(".pg-menu")), await box(trigger)];
  expect(Math.abs(list.y - control.y - control.height - 4)).toBeLessThan(1);
  expect(Math.abs(right(list) - right(control))).toBeLessThan(1);
  const settled = await watched();
  expect(settled).toBeGreaterThan(3);
  await page.waitForTimeout(300);
  expect(await watched()).toBe(settled);
  await page.keyboard.press("Escape");
  await gone(page.getByRole("menu"));
  await page.evaluate(() => scrollBy(0, 10));
  await page.waitForTimeout(100);
  expect(await watched()).toBe(settled);
});

describe("a select", () => {
  test("is the browser's own under a finger and a popup under a mouse", async () => {
    const touch = await open({ part: "Select", ...PHONE });
    const first = touch.page.locator('[data-state="Chosen"]');
    expect(await first.locator("select").count()).toBe(1);
    expect((await box(first.locator("select"))).height).toBeGreaterThanOrEqual(44);
    expect(
      await first.locator("select").evaluate((element) => getComputedStyle(element).fontSize),
    ).toBe("16px");
    await first.locator("select").selectOption("day");
    expect(await first.locator("select").inputValue()).toBe("day");

    const mouse = await open({ part: "Select" });
    expect(await mouse.page.locator('[data-state="Chosen"] select').count()).toBe(0);
  });

  test("keeps focus and its value when the pointer changes", async () => {
    const { page } = await open({ part: "Select" });
    const state = page.locator('[data-state="Chosen"]');
    const trigger = state.getByRole("combobox");
    await trigger.click();
    await page.getByRole("listbox").getByRole("option", { name: "Every day" }).click();
    await page.getByRole("listbox").waitFor({ state: "hidden" });
    await trigger.focus();
    const session = await page.context().newCDPSession(page);
    await session.send("Emulation.setTouchEmulationEnabled", { enabled: true });
    await session.send("Emulation.setEmitTouchEventsForMouse", { enabled: true });
    await state.locator("select").waitFor();
    expect(await state.locator("select").inputValue()).toBe("day");
    expect(await page.evaluate(() => document.activeElement?.tagName)).toBe("SELECT");
  });

  test("turns up near the bottom, stays in the window, and shows whole labels", async () => {
    const { page } = await open({ part: "Select", height: 420 });
    const trigger = page.locator('[data-state="In a field"]').getByRole("combobox");
    await trigger.scrollIntoViewIfNeeded();
    await trigger.click();
    const list = page.getByRole("listbox");
    await list.waitFor();
    await page.waitForTimeout(100);
    const [popup, control] = [await box(list), await box(trigger)];
    expect(popup.y).toBeGreaterThanOrEqual(0);
    expect(popup.y + popup.height).toBeLessThanOrEqual(420);
    expect(popup.y + popup.height <= control.y || popup.y >= control.y + control.height).toBe(true);
  });
});

describe("text and number fields", () => {
  test("a number keeps unreadable text, and says so once the field is left", async () => {
    const { page } = await open({ part: "NumberField" });
    const field = page.locator('[data-state="Valid"]').getByRole("spinbutton");
    await field.fill("");
    await field.pressSequentially("12e");
    expect(await field.getAttribute("aria-invalid")).toBe(null);
    await page.keyboard.press("Tab");
    expect(await field.inputValue()).toBe("12e");
    expect(await field.getAttribute("aria-invalid")).toBe("true");
    await page.locator('[data-state="Valid"]').getByText("Enter a number").waitFor();
    await field.focus();
    await page.mouse.wheel(0, 100);
    await page.keyboard.press("ArrowUp");
    expect(await field.inputValue()).toBe("12e");
  });

  test("no part of a password is in the page's HTML, not even for a moment", async () => {
    const { page } = await open({ part: "SignInScreen", state: "One token" });
    const field = page.getByLabel("Admin token");
    await field.evaluate((input) => {
      const seen: string[] = [];
      Object.assign(window, { seen });
      new MutationObserver((changes) => {
        for (const { attributeName, target, oldValue } of changes) {
          const now = (target as Element).getAttribute(attributeName ?? "");
          if (`${oldValue}${now}`.includes("invented")) seen.push(attributeName ?? "");
        }
      }).observe(document.documentElement, {
        attributes: true,
        attributeOldValue: true,
        subtree: true,
      });
      return input.isConnected;
    });
    await field.pressSequentially("invented");
    await page.getByRole("button", { name: "Show" }).click();
    await field.pressSequentially(" text");
    await field.press("Enter");
    await page.getByRole("alert").waitFor();
    expect(await field.inputValue()).toBe("invented text");
    expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toEqual([]);
    expect(await page.content()).not.toContain("invented");
  });

  test("inputs are 44px tall with 16px text on a phone", async () => {
    for (const part of ["TextField", "NumberField", "FormField"]) {
      const { page } = await open({ part, ...PHONE });
      const small = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>(".pg-text-field")]
          .filter((element) => {
            const input = element.querySelector(".pg-text-field-input");
            if (!input) return true;
            const { fontSize } = getComputedStyle(input);
            return element.offsetHeight < 44 || Number.parseFloat(fontSize) < 16;
          })
          .map((element) => element.outerHTML),
      );
      expect({ part, small }).toEqual({ part, small: [] });
    }
  });

  test("a refused form moves focus to the first wrong field without moving the page", async () => {
    const { page } = await open({ part: "FormField" });
    const submit = button(page, "Add item");
    const before = await box(submit);
    await submit.click();
    await page.getByText("Enter an address.").waitFor();
    await page.waitForFunction(
      () => document.activeElement?.getAttribute("aria-invalid") === "true",
    );
    expect((await box(submit)).y).toBe(before.y);
  });
});

describe("a choice of segments", () => {
  test("has one Tab stop, and arrows skip what is blocked", async () => {
    const { page } = await open({ part: "SegmentedControl" });
    const range = page.locator('[data-state="Range"]');
    await page.keyboard.press("Tab");
    expect(await focus(page)).toBe("7 d");
    await page.keyboard.press("ArrowRight");
    expect(await focus(page)).toBe("All");
    expect(await range.getByRole("radio", { name: "All" }).getAttribute("aria-checked")).toBe(
      "true",
    );
    await page.keyboard.press("ArrowRight");
    expect(await focus(page)).toBe("24 h");
    await page.keyboard.press("Tab");
    expect(await range.evaluate((element) => element.contains(document.activeElement))).toBe(false);
  });

  test("a line of segments that scrolls shows where there is more, and keeps the choice in view", async () => {
    const { page } = await open({ part: "SegmentedControl", ...PHONE });
    const line = page.locator('[data-state="Many, on one line that scrolls"] .pg-segments');
    expect(await line.getAttribute("data-more")).toBe("end");
    expect(await line.evaluate((box) => getComputedStyle(box).maskImage)).toContain("gradient");
    await line
      .getByRole("radio", { name: /Documents/ })
      .evaluate((radio: HTMLElement) => radio.click());
    await page.locator('.pg-segments[data-more="start"]').waitFor();
    expect(
      await line.evaluate((box) => {
        const chosen = box.querySelector('[aria-checked="true"]')?.getBoundingClientRect();
        const frame = box.getBoundingClientRect();
        return chosen !== undefined && chosen.left >= frame.left && chosen.right <= frame.right + 1;
      }),
    ).toBe(true);
  });

  test("on a phone it fills the width in equal 44px parts", async () => {
    const { page } = await open({ part: "SegmentedControl", ...PHONE });
    const parts = await page.locator('[data-state="Range"]').getByRole("radio").all();
    const boxes = await Promise.all(parts.map((part) => box(part)));
    for (const one of boxes) {
      expect(one.height).toBeGreaterThanOrEqual(44);
      expect(Math.abs(one.width - (boxes[0]?.width ?? 0))).toBeLessThan(1);
    }
  });
});

test("a field shows its focus as clearly when something is wrong with it", async () => {
  for (const [part, box, input] of [
    ["TextField", ".pg-text-field", ".pg-text-field-input"],
    ["Combobox", ".pg-combobox-box", ".pg-combobox-input"],
    ["SearchField", ".pg-search", ".pg-search-input"],
  ] as const) {
    const { page } = await open({ part });
    const look = (state: string | null) =>
      page.evaluate(
        async ([outer, inner, what]) => {
          const one = [...document.querySelectorAll<HTMLElement>(outer)].find(
            (each) => !["data-invalid", "data-blocked"].some((name) => each.hasAttribute(name)),
          );
          if (!one) return null;
          if (what) one.setAttribute(what, "");
          one.style.transition = "none";
          const read = () => {
            const { borderTopColor, outlineStyle, outlineWidth } = getComputedStyle(one);
            return [borderTopColor, outlineStyle, outlineWidth].join(" ");
          };
          const before = read();
          one.querySelector<HTMLElement>(inner)?.focus();
          const after = read();
          (document.activeElement as HTMLElement).blur();
          if (what) one.removeAttribute(what);
          return { before, after };
        },
        [box, input, state] as const,
      );
    const usual = await look(null);
    expect(usual?.after).toContain("solid 1px");
    for (const state of ["data-invalid", "data-blocked"]) {
      const shown = await look(state);
      expect([part, state, shown?.after]).toEqual([part, state, usual?.after]);
    }
    // Under the pointer too.
    await page.locator(box).first().hover();
    expect([part, "hover", (await look(null))?.after]).toEqual([part, "hover", usual?.after]);
  }
});

test("a locked switch still shows whether it is on, in both themes", async () => {
  for (const mode of ["light", "dark"] as const) {
    const { page } = await open({ part: "Switch", mode });
    const colors = await page.evaluate(() => {
      const [first] = document.querySelectorAll<HTMLElement>(".pg-switch-track");
      if (!first) return null;
      const look = (checked: boolean) => {
        const track = first.cloneNode(true) as HTMLElement;
        track.setAttribute("aria-checked", String(checked));
        track.setAttribute("aria-disabled", "true");
        first.after(track);
        const { opacity, backgroundColor } = getComputedStyle(track);
        const canvas = document.createElement("canvas").getContext("2d");
        if (!canvas) return [0, 0, 0];
        for (const [color, share] of [
          [getComputedStyle(document.body).backgroundColor, 1],
          [backgroundColor, Number(opacity)],
        ] as const) {
          canvas.globalAlpha = share;
          canvas.fillStyle = color;
          canvas.fillRect(0, 0, 1, 1);
        }
        return [...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3);
      };
      return [look(true), look(false)];
    });
    const light = (color: readonly number[] | undefined) => {
      const [r = 0, g = 0, b = 0] = (color ?? []).map((part) => {
        const share = part / 255;
        return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const [on, off] = [light(colors?.[0]), light(colors?.[1])];
    expect([mode, (Math.max(on, off) + 0.05) / (Math.min(on, off) + 0.05) > 2]).toEqual([
      mode,
      true,
    ]);
  }
});

describe("toasts", () => {
  test("a pointer over them stops the clock", async () => {
    const { page } = await open({ part: "Toast", state: "Opened by hand" });
    await page.clock.install();
    await button(page, "Copy").click();
    const toast = page.getByRole("status").filter({ hasText: "Copied example/tools" });
    await toast.hover();
    await page.clock.runFor(20_000);
    expect(await toast.isVisible()).toBe(true);
    await page.mouse.move(5, 5);
    await page.clock.runFor(4100);
    await gone(toast);
  });

  test("sit under the strip on a phone and in the corner elsewhere", async () => {
    const phone = await open({ part: "Toast", state: "Three at once", ...PHONE });
    const top = await box(phone.page.locator(".pg-toasts"));
    expect(top.y).toBe(58);
    expect(top.width).toBe(390 - 24);
    const desktop = await open({ part: "Toast", state: "Three at once" });
    const corner = await box(desktop.page.locator(".pg-toasts"));
    expect(corner.x + corner.width).toBe(1280 - 16);
    expect(corner.y + corner.height).toBe(800 - 16);
    const height = await desktop.page.evaluate(() =>
      document.documentElement.style.getPropertyValue("--pg-toast-height"),
    );
    expect(Number.parseFloat(height)).toBeGreaterThanOrEqual(corner.height);
  });
});

describe("a combobox", () => {
  test("finds by any typed word, chooses with Enter, and gives focus back", async () => {
    const { page, problems } = await open({ part: "Combobox" });
    const trigger = page.locator('[data-state="Picks from a list"]').getByRole("combobox");
    await trigger.focus();
    await page.keyboard.press("Enter");
    const list = page.getByRole("listbox");
    await list.waitFor();
    await page.waitForFunction(() => document.activeElement?.tagName === "INPUT");
    await page.keyboard.type("engine SAMPLE");
    await page.waitForFunction(() => document.querySelectorAll('[role="option"]').length === 1);
    await page.keyboard.press("Enter");
    await list.waitFor({ state: "hidden" });
    expect(await trigger.textContent()).toBe("sample/tile-engine");
    expect(await trigger.evaluate((element) => element === document.activeElement)).toBe(true);
    expect(problems).toEqual([]);
  });

  test("says when nothing matches, and Escape changes nothing", async () => {
    const { page } = await open({ part: "Combobox" });
    const field = page.locator('[data-state="Typed in place"]').getByRole("combobox");
    await field.fill("zzz");
    const spoken = page.locator('[data-state="Typed in place"] [aria-live="polite"]');
    expect(await spoken.textContent()).toBe("No match");
    await page.keyboard.press("Escape");
    expect(await spoken.textContent()).toBe("");
    expect(await field.inputValue()).toBe("example/tools");
    await page.keyboard.press("Escape");
    expect(await field.inputValue()).toBe("example/tools");
    await field.fill("");
    await page.keyboard.press("Tab");
    expect(await field.inputValue()).toBe("example/tools");
  });

  test("makes a new option from what was typed", async () => {
    const { page } = await open({ part: "Combobox" });
    const trigger = page.locator('[data-state="Makes a new one"]').getByRole("combobox");
    await trigger.click();
    await page.getByRole("listbox").waitFor();
    expect(await page.getByRole("option", { name: /Create/ }).count()).toBe(0);
    await page.keyboard.type("weekly");
    await page.getByRole("option", { name: 'Create "weekly"' }).click();
    await page.getByRole("listbox").waitFor({ state: "hidden" });
    expect(await trigger.textContent()).toBe("weekly");
    await trigger.click();
    await page.getByRole("option", { name: "weekly" }).waitFor();
    expect(await page.getByRole("option").allTextContents()).toEqual([
      "nightly",
      "staging",
      "weekly",
    ]);
  });

  test("free text is kept as typed, and Enter does not take a suggestion by itself", async () => {
    const { page } = await open({ part: "Combobox" });
    const state = page.locator('[data-state="Free text with suggestions"]');
    const field = state.getByRole("combobox");
    await field.pressSequentially("Example/To");
    await page.getByRole("option", { name: "example/tools" }).waitFor();
    await page.keyboard.press("Enter");
    expect(await field.inputValue()).toBe("Example/To");
    await page.keyboard.press("Escape");
    expect(await field.inputValue()).toBe("Example/To");
    await page.keyboard.press("ArrowDown");
    await page.getByRole("listbox").waitFor();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await state.getByText(/^Picked /).waitFor();
    expect(await field.inputValue()).toBe("example/emulator");
  });

  test("in a dialog, Escape and a press outside close only the list", async () => {
    const { page, problems } = await open({ part: "Combobox", state: "In a dialog" });
    const trigger = page.getByRole("combobox", { name: "Item" });
    await trigger.click();
    const list = page.getByRole("listbox");
    await list.waitFor();
    await page.keyboard.press("Escape");
    await list.waitFor({ state: "hidden" });
    await trigger.click();
    await list.waitFor();
    await page.mouse.click(5, 5);
    await list.waitFor({ state: "hidden" });
    await page.waitForTimeout(250);
    expect(await page.getByRole("dialog", { name: "Move the copy" }).isVisible()).toBe(true);
    expect(problems).toEqual([]);
  });

  test("on a phone the list has 44px rows and nearly the full width", async () => {
    const { page } = await open({ part: "Combobox", state: "Open, with headings", ...PHONE });
    const popup = page.locator(".pg-combobox-popup");
    await popup.waitFor();
    await page.waitForTimeout(100);
    expect((await box(popup)).width).toBe(390 - 16);
    for (const option of await page.getByRole("option").all()) {
      expect((await box(option)).height).toBeGreaterThanOrEqual(44);
    }
  });
});

describe("a save bar", () => {
  test("is at the bottom of a short page and of a long one, above the phone bar", async () => {
    for (const state of ["On a short page", "On a long page"]) {
      for (const size of [{ width: 1280, height: 800 }, PHONE]) {
        const { page } = await open({ part: "SaveBar", state, ...size });
        const bar = page.getByRole("region", { name: "Unsaved changes" });
        await page.waitForTimeout(50);
        const phoneBar = size.width < 768 ? (await box(page.locator(".pg-phone-bar"))).height : 0;
        const bottom = async () => {
          const { y, height } = await box(bar);
          return Math.round(y + height);
        };
        const where = { state, width: size.width };
        expect({ ...where, bottom: await bottom() }).toEqual({
          ...where,
          bottom: size.height - phoneBar,
        });
        await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
        expect(await bottom()).toBe(size.height - phoneBar);
        const last = await box(page.locator(".pg-section"));
        expect(last.y + last.height).toBeLessThanOrEqual((await box(bar)).y);
      }
    }
  });

  test("leaves with its last words, frees its space, and gives focus back", async () => {
    const { page } = await open({ part: "SaveBar", state: "On a short page" });
    const height = () =>
      page.evaluate(() => document.documentElement.style.getPropertyValue("--pg-save-bar-height"));
    const field = page.getByRole("textbox", { name: "Name" });
    await field.focus();
    expect(Number.parseFloat(await height())).toBeGreaterThan(40);
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    expect(await focus(page)).toBe("Save");
    await page.keyboard.press("Enter");
    expect(await page.locator(".pg-save-bar").textContent()).not.toContain("0 unsaved");
    await gone(page.locator(".pg-save-bar"));
    expect(await height()).toBe("");
    expect(await field.evaluate((element) => element === document.activeElement)).toBe(true);
  });
});

test("a copy that is blocked shows the whole value, selected, and never says Copied", async () => {
  const { page } = await open({ part: "CopyButton" });
  await button(page, "Copy by hand").click();
  const field = page.getByRole("textbox", { name: "Copy by hand" });
  await field.waitFor();
  await page.waitForFunction(() => document.activeElement?.tagName === "TEXTAREA");
  expect(await field.inputValue()).toBe("it_01hq8z6y4f7m");
  expect(
    await field.evaluate((element: HTMLTextAreaElement) => [
      element.selectionStart,
      element.selectionEnd,
    ]),
  ).toEqual([0, 15]);
  await page.keyboard.press("Escape");
  await focusBecomes(page, "Copy by hand");
  await gone(field);
});

describe("copying inside a dialog", () => {
  const copyIn = async (block: "nothing" | "the API" | "everything") => {
    const { page, problems } = await open({ part: "CopyButton", state: "In a dialog" });
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.evaluate(async (what) => {
      await navigator.clipboard.writeText("old");
      const read = navigator.clipboard.readText.bind(navigator.clipboard);
      Object.assign(window, { readCopied: read });
      if (what === "nothing") return;
      // As on plain HTTP, where the browser leaves it out.
      Object.defineProperty(navigator, "clipboard", { value: undefined });
      if (what === "everything") document.execCommand = () => false;
    }, block);
    await button(page, "Copy key").click();
    return { page, problems };
  };
  const copied = (page: Page) =>
    page.evaluate(() => (window as unknown as { readCopied: () => Promise<string> }).readCopied());

  test.each(["nothing", "the API"] as const)("works with %s missing", async (block) => {
    const { page, problems } = await copyIn(block);
    await page.getByRole("status").filter({ hasText: "Copied" }).waitFor();
    expect(await copied(page)).toBe("it_01hq8z6y4f7m");
    expect(await dialog(page, "Your new key").isVisible()).toBe(true);
    expect(await inside(page, ".pg-copy")).toBe(true);
    expect(problems).toEqual([]);
  });

  test("with everything blocked, the value opens above it, and Escape closes only that", async () => {
    const { page } = await copyIn("everything");
    const byHand = dialog(page, "Copy key");
    await byHand.waitFor();
    expect(await byHand.getByRole("textbox").inputValue()).toBe("it_01hq8z6y4f7m");
    expect(await copied(page)).toBe("old");
    await page.waitForFunction(() => document.activeElement?.tagName === "TEXTAREA");
    await page.keyboard.press("Escape");
    await gone(byHand);
    expect(await dialog(page, "Your new key").isVisible()).toBe(true);
    await focusBecomes(page, "Copy key");
  });
});

test("the shortcut sheet lists what works now, and the page is quiet under it", async () => {
  const { page, problems } = await open({
    part: "ShortcutSheet",
    state: "What works on the page now",
  });
  await page.keyboard.press("j");
  await page.getByText("Row 2").waitFor();
  await page.keyboard.press("?");
  const sheet = dialog(page, "Keyboard shortcuts");
  await sheet.getByText("Next row").waitFor();
  await page.keyboard.press("j");
  await page.keyboard.press("Escape");
  await gone(sheet);
  expect(await page.getByText("Row 2").isVisible()).toBe(true);
  expect(problems).toEqual([]);
});

test("a question about several unsaved drafts reads as one sentence", async () => {
  for (const size of [{ width: 1280, height: 800 }, PHONE]) {
    const { page, problems } = await open({
      part: "useUnsavedGuard",
      state: "With the dialog",
      ...size,
    });
    await button(page, "Unsaved schedule").click();
    await button(page, "Unsaved note").click();
    await button(page, "Leave the page").click();
    await question(page).waitFor();
    await question(page).getByText("You will lose the new schedule and the note.").waitFor();
    await focusBecomes(page, "Stay");
    if (process.env.PERGOLA_SHOT) {
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${process.env.PERGOLA_SHOT}.${size.width}.png` });
    }
    await page.keyboard.press("Enter");
    await page.getByText("Answer: stays").waitFor();
    await focusBecomes(page, "Leave the page");
    await page.keyboard.press("Enter");
    await button(page, "Leave").click();
    await page.getByText("Answer: may leave").waitFor();
    expect(problems).toEqual([]);
  }
});

test("a setting saves on Enter, says so, and then goes quiet", async () => {
  const { page } = await open({ part: "SettingRow" });
  const field = page.getByRole("spinbutton", { name: "Check every" });
  await field.fill("30");
  await page.keyboard.press("Enter");
  const row = page.locator(".pg-setting").first();
  await row.getByText("Saved", { exact: true }).waitFor();
  await row.getByText("Saved", { exact: true }).waitFor({ state: "detached" });
  expect(await field.inputValue()).toBe("30");
});

test.concurrent.each([
  "FormField",
  "TextField",
  "NumberField",
  "Switch",
  "SegmentedControl",
  "Dialog",
  "ConfirmDialog",
  "Toast",
  "Menu",
  "Select",
  "Combobox",
  "SettingRow",
  "SaveBar",
  "CopyButton",
  "ShortcutSheet",
])("%s fits a 320px window, with a colored accent too", async (part) => {
  const { default: gallery } = await import(`../../gallery/parts/${part}.tsx`);
  const states: { name: string; solo?: boolean }[] = gallery.states;
  const views = [undefined, ...states.filter(({ solo }) => solo).map(({ name }) => name)];
  for (const state of views) {
    const { page } = await open({
      part,
      width: 320,
      height: 568,
      theme: "pink",
      ...(state ? { state } : {}),
    });
    const over = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect({ part, state, over }).toEqual({ part, state, over: 0 });
    await page.close();
  }
});

test("fields work from static.css alone, with no script and no inline style", async () => {
  const css = readFileSync(join(import.meta.dir, "../../static.css"), "utf8");
  const hash = createHash("sha256").update(css).digest("base64");
  const policy = `default-src 'none'; style-src 'sha256-${hash}'; form-action 'self'; base-uri 'none'`;
  const field = (props: Partial<FormFieldProps>, input: Partial<TextFieldProps>) =>
    createElement(
      FormField,
      { label: "Token", ...props } as FormFieldProps,
      createElement(TextField, { value: "", onValueChange: () => {}, ...input }),
    );
  const markup = renderToStaticMarkup(
    createElement(
      "form",
      { method: "post" },
      field({ label: "Name", hint: "As on your badge." }, { name: "name" }),
      field(
        { error: "That token is not known.", required: true },
        { name: "token", type: "password", autoComplete: "current-password" },
      ),
    ),
  );
  expect(markup).not.toContain("style=");
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch: () =>
      new Response(
        `<!doctype html><html lang="en"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Sign in</title><style>${css}</style></head><body>${markup}</body></html>`,
        { headers: { "content-type": "text/html", "content-security-policy": policy } },
      ),
  });
  const browser = await launch();
  try {
    for (const phone of [false, true]) {
      const context = await browser.newContext({
        javaScriptEnabled: false,
        colorScheme: "light",
        viewport: phone ? { width: 320, height: 568 } : { width: 1280, height: 800 },
        hasTouch: phone,
        isMobile: phone,
      });
      const page = await context.newPage();
      const problems: string[] = [];
      page.on("console", (message) => problems.push(message.text()));
      await page.goto(server.url.href);
      const token = page.getByLabel("Token", { exact: true });
      const frame = page.locator(".pg-text-field").nth(1);
      const look = await frame.evaluate((element) => {
        const { borderTopColor, borderTopWidth, borderRadius } = getComputedStyle(element);
        const wrong = getComputedStyle(
          element.closest(".pg-field")?.querySelector(".pg-field-error") ?? element,
        );
        return { borderTopColor, borderTopWidth, borderRadius, size: wrong.fontSize };
      });
      expect(look).toEqual({
        borderTopColor: "rgb(184, 74, 58)",
        borderTopWidth: "1px",
        borderRadius: "5px",
        size: phone ? "13px" : "12px",
      });
      expect((await box(frame)).height).toBe(phone ? 44 : 32);
      expect(await token.evaluate((element) => getComputedStyle(element).fontSize)).toBe(
        phone ? "16px" : "13px",
      );
      await page.getByText("Token", { exact: true }).click();
      await page.keyboard.type("abc");
      expect(await token.inputValue()).toBe("abc");
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
      ).toBeLessThanOrEqual(0);
      expect(problems).toEqual([]);
      await context.close();
    }
  } finally {
    await browser.close();
    await server.stop(true);
  }
});

describe("with a scrollbar that takes room", () => {
  let browser: Browser;
  let server: Bun.Server<undefined>;
  let folder: string;
  beforeAll(async () => {
    folder = await mkdtemp(join(tmpdir(), "pergola-scroll-"));
    await buildGallery(folder);
    server = serveGallery(folder);
    const executablePath = process.env.PERGOLA_CHROMIUM;
    browser = await chromium.launch({
      ...(executablePath ? { executablePath } : {}),
      ignoreDefaultArgs: ["--hide-scrollbars"],
    });
  });
  afterAll(async () => {
    await browser?.close();
    await server?.stop(true);
    if (folder) await rm(folder, { recursive: true, force: true });
  });

  test("opening a dialog moves nothing behind it, and the page stops scrolling", async () => {
    const page = await browser.newPage({ viewport: { width: 1000, height: 500 } });
    page.setDefaultTimeout(5000);
    await page.goto(`${server.url.href}frame.html?part=Dialog&state=Opened+by+hand`);
    const line = page.getByText("Line 1 of a body");
    await line.waitFor();
    const bar = await page.evaluate(() => innerWidth - document.documentElement.clientWidth);
    expect(bar).toBeGreaterThan(0);
    await page.evaluate(() => scrollTo(0, 20));
    const before = await box(line);
    await button(page, "New key").click();
    await dialog(page).waitFor();
    await page.waitForTimeout(300);
    expect(await box(line)).toEqual(before);
    await page.mouse.move(30, 300);
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(100);
    expect(await page.evaluate(() => scrollY)).toBe(20);
    await page.keyboard.press("Escape");
    await gone(dialog(page));
    await page.waitForTimeout(50);
    expect(await box(line)).toEqual(before);
  });
});

test("a field in a setting has the width it is given, and all of it on a phone", async () => {
  const state = '[data-state="Fields of 160, 280 and 440px"]';
  const widths = async (width: number) => {
    const { page } = await open({ part: "SettingRow", width });
    return page
      .locator(`${state} .pg-text-field`)
      .evaluateAll((all) => all.map((field) => field.getBoundingClientRect().width));
  };
  expect(await widths(1100)).toEqual([160, 280, 440]);
  const phone = await widths(390);
  expect(new Set(phone).size).toBe(1);
  expect(phone[0]).toBeGreaterThan(300);
});

test("links of a choice stand side by side on a line that scrolls", async () => {
  for (const width of [390, 1280]) {
    const { page } = await open({ part: "SegmentedControl", width });
    for (const name of ["Many links, on one line that scrolls", "Many, on one line that scrolls"]) {
      const tight = await page
        .locator(`[data-state="${name}"] .pg-segment`)
        .evaluateAll((all) =>
          all.filter((one) => one.scrollWidth > one.clientWidth).map((one) => one.textContent),
        );
      expect({ width, name, tight }).toEqual({ width, name, tight: [] });
    }
  }
});

test("a choice at the end of a section's line breaks no word on a phone", async () => {
  const { page } = await open({ part: "SegmentedControl", width: 390 });
  const labels = page.locator(`[data-state="At the end of a section's line"] .pg-segment-label`);
  const heights = await labels.evaluateAll((all) =>
    all.map((one) => one.getClientRects().length * one.getBoundingClientRect().height),
  );
  expect(Math.max(...heights)).toBeLessThan(24);
});

test("the fade beside a line of choices is right in the first frame of a new width", async () => {
  const { page } = await open({ part: "SegmentedControl", width: 390 });
  const wrong = await page.evaluate(async () => {
    const found: string[] = [];
    const frame = () => new Promise(requestAnimationFrame);
    for (const line of document.querySelectorAll('.pg-segments[data-overflow="scroll"]')) {
      for (const width of ["44px", "", "80px", ""]) {
        if (line.parentElement) line.parentElement.style.width = width;
        // The first of these is before the browser has laid out the new width, and the second after it has drawn it.
        await frame();
        await frame();
        const says = line.getAttribute("data-more") ?? "none";
        const isMoved = line.scrollLeft > 1;
        if (["both", "start"].includes(says) !== isMoved) {
          found.push(`${says} at ${line.scrollLeft} of ${width || "all"}`);
        }
        await frame();
        await frame();
      }
    }
    return found;
  });
  expect(wrong).toEqual([]);
});
