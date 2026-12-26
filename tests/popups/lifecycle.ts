import type { Page } from "playwright-core";
import { check, equal, type Lab, test } from "./check";

test(
  "hydration",
  "hydration",
  1,
  "Server render an open Editor and native touch picker → hydrate → close",
  async ({ page, dialog, key, focus, gone, controls }) => {
    const html = await (await page.request.get(page.url())).text();
    check(!html.includes("ERROR "), `SSR failed ${html.slice(230, 525)}`);
    const { native, modal } = await page.evaluate((html) => {
      const doc = new DOMParser().parseFromString(html, "text/html");
      return {
        native: doc.querySelector("select")?.value,
        modal: doc.body.textContent?.includes("Change the fruit"),
      };
    }, html);
    equal(native, "0", "SSR selection");
    check(!modal, "Modal rendered on server");
    await dialog.waitFor();
    await focus(dialog);
    await key("Escape");
    await gone(dialog);
    check(await controls.select.isVisible(), "Lost picker on hydration");
  },
  { query: "native&start" },
);
test(
  "refresh",
  "lifecycle",
  1,
  "Open editor → type app in Search → redraw every second",
  async ({ page, open, controls, list, focus, key, results }) => {
    await open("dialog");
    await controls.combo.fill("app");
    await list.waitFor();
    const start = await page.evaluate(() => window.lab.ticks);
    await page.waitForFunction((t) => window.lab.ticks >= t + 2, start, { timeout: 3500 });
    await focus(controls.combo);
    equal(await controls.combo.inputValue(), "app", "Text after refresh");
    check(await list.isVisible(), "List closed on refresh");
    await key("Enter");
    equal(await results(), ["pick 2"], "Pick after refresh");
  },
  { query: "refresh" },
);
test(
  "fast-close",
  "lifecycle",
  2,
  "Press Enter, Escape ten times in quick succession",
  async ({ controls, key, dialog, gone, results, focus }) => {
    await controls.dialog.focus();
    for (let i = 0; i < 10; i++) await key("Enter", "Escape");
    await gone(dialog);
    await focus(controls.dialog);
    equal(await results(), Array(10).fill("escape"), "Close events");
  },
);

async function released({ button, page, focus, results }: Lab) {
  const outside = button("Outside");
  await outside.focus();
  await focus(outside);
  await outside.click();
  equal((await results()).at(-1), "background", "Click after dismissal");
  await page.mouse.move(70, 100);
  await page.mouse.wheel(0, 250);
  await page.waitForFunction(() => scrollY > 10);
}
async function listeners(page: Page) {
  if (page.context().browser()?.browserType().name() !== "chromium") return;
  const cdp = await page.context().newCDPSession(page);
  const totals: Record<string, number> = {};
  for (const expression of ["window", "document", "document.documentElement", "document.body"]) {
    const { result } = await cdp.send("Runtime.evaluate", { expression });
    check(result.objectId, `Cannot inspect ${expression}`);
    const { listeners } = await cdp.send("DOMDebugger.getEventListeners", {
      objectId: result.objectId,
    });
    for (const { type, useCapture } of listeners) {
      const id = [expression, type, useCapture ? "capture" : "bubble"].join(" ");
      totals[id] = (totals[id] ?? 0) + 1;
    }
  }
  await cdp.detach();
  return totals;
}

for (const part of ["dialog", "confirm", "select", "combo", "menu", "toast"] as const) {
  const k = part === "combo" ? "ArrowDown" : "Enter";
  test(
    `unmount-${part}`,
    "lifecycle",
    1,
    `Open ${part} → unmount → focus, click and scroll background`,
    async (l) => {
      await l.open(part, k);
      await l.change("unmount");
      for (const role of ["alert", "listbox", "menu", "dialog", "alertdialog"] as const)
        await l.gone(l.role(role));
      await released(l);
    },
    { query: `part=${part}` },
  );
  test(
    `cycles-${part}`,
    "lifecycle",
    2,
    `Warm up ${part} → open and dismiss 200 times → click and scroll`,
    async (l) => {
      const { controls, page, role, key, visible, gone, settle, button, notes } = l;
      const popup = role(
        (
          {
            dialog: "dialog",
            confirm: "alertdialog",
            toast: "alert",
            combo: "listbox",
            select: "listbox",
            menu: "menu",
          } as const
        )[part],
      );
      async function cycle() {
        await controls[part].press(k);
        await visible(popup);
        if (part === "toast") await key("F6");
        await key("Escape");
        await gone(popup);
      }
      async function snapshot() {
        await button("Outside").focus();
        await settle();
        return listeners(page);
      }
      await cycle();
      const before = await snapshot();
      for (let i = 0; i < 200; i++) {
        try {
          await cycle();
        } catch (error) {
          throw new Error(`Cycle ${i + 1}: ${error}`);
        }
      }
      const after = await snapshot();
      notes.push("200 completed");
      await released(l);
      if (before && after) {
        const added = Object.entries(after).filter(([name, n]) => n > (before[name] ?? 0));
        equal(added, [], "Growing listener counts");
      }
    },
    { query: `part=${part}`, media: "motion" },
  );
}
