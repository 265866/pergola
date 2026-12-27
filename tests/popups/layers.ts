import { active, check, equal, hit, rect, test, within } from "./check";

test(
  "dialog-start",
  "dialog",
  2,
  "Open editor → Escape",
  async ({ open, dialog, focus, key, gone, controls, results }) => {
    await open("dialog");
    await focus(dialog);
    await key("Escape");
    await gone(dialog);
    await focus(controls.dialog);
    equal(await results(), ["escape"], "Dismissal");
  },
);
test(
  "dialog-initial",
  "dialog",
  2,
  "Open editor with initial focus on Comment → Close",
  async ({ open, role, focus, button, gone, dialog, results }) => {
    await open("dialog");
    await focus(role("textbox", "Comment"));
    await button("Close").click();
    await gone(dialog);
    equal(await results(), ["close-button"], "Dismissal");
  },
  { query: "initial" },
);
for (const part of ["dialog", "confirm"] as const) {
  for (const k of ["Tab", "Shift+Tab"]) {
    test(
      `${part}-trap-${k}`,
      part,
      1,
      `Open ${part} → press ${k} through two cycles`,
      async ({ open, dialog, confirm, key, settle, page }) => {
        await open(part);
        const modal = part === "dialog" ? dialog : confirm;
        const stops = new Set<string>();
        for (let i = 0; i < 16; i++) {
          await key(k);
          await settle();
          check(await within(modal), `Focus left on ${k} #${i + 1}`);
          stops.add(
            await page.evaluate(
              () =>
                document.activeElement?.textContent ||
                document.activeElement?.getAttribute("aria-label") ||
                "",
            ),
          );
        }
        for (const label of part === "dialog" ? ["Comment", "Done", "More"] : ["Cancel", "Erase"])
          check(stops.has(label), `${label} unreachable by ${k}`);
      },
    );
  }
  test(
    `${part}-script-focus`,
    part,
    1,
    `Open ${part} → focus Outside by script`,
    async ({ open, page, dialog, confirm, settle }) => {
      await open(part);
      await page.locator("#outside").evaluate((e) => e.focus());
      await settle();
      check(await within(part === "dialog" ? dialog : confirm), "Script moved focus behind modal");
    },
  );
}
test(
  "dialog-scroll",
  "dialog",
  2,
  "Open long Editor → Tab to content → PageDown",
  async ({ page, open, dialog, key, settle, button }) => {
    await open("dialog");
    check(
      (await rect(dialog)).height <= (await page.evaluate(() => innerHeight * 0.85 + 1)),
      "Dialog exceeds 85dvh",
    );
    for (let i = 0; i < 12; i++) {
      await key("Tab");
      if (
        await page.evaluate(() => {
          const e = document.activeElement;
          return (
            e instanceof HTMLElement &&
            e.scrollHeight > e.clientHeight + 1 &&
            ["auto", "scroll"].includes(getComputedStyle(e).overflowY)
          );
        })
      ) {
        await key("PageDown");
        await page.waitForFunction(() => Number(document.activeElement?.scrollTop) > 0);
        await settle();
        await hit(button("Done"));
        await hit(button("Close"));
        return;
      }
    }
    throw new Error("Scrollable body was not a Tab stop");
  },
  { query: "scroll" },
);
for (const mode of ["remove", "disable", "rebuild", "byname", "late"] as const) {
  test(
    `return-${mode}`,
    "dialog",
    2,
    `Open editor → ${mode === "late" ? "Escape → rebuild opener" : `${mode} opener → Escape`}`,
    async ({ open, key, change, gone, dialog, focus, controls, role }) => {
      await open("dialog");
      if (mode !== "late") await change(mode === "byname" ? "rebuild" : mode);
      await key("Escape");
      await gone(dialog);
      if (mode === "late") {
        await focus(controls.dialog);
        await change("rebuild");
      }
      await focus(mode === "remove" || mode === "disable" ? role("main") : controls.dialog);
    },
    { query: mode === "byname" ? "byname" : "" },
  );
}
test(
  "confirm-cancel",
  "confirm",
  1,
  "Remove record → Escape",
  async ({ open, focus, button, key, gone, confirm, controls, results }) => {
    await open("confirm");
    await focus(button("Cancel"));
    await key("Escape");
    await gone(confirm);
    equal(await results(), ["false"], "Confirmation");
    await focus(controls.confirm);
  },
);
test(
  "confirm-promise",
  "confirm",
  1,
  "Ask twice → accept second request",
  async ({ button, role, results, focus, key, gone, confirm }) => {
    await button("Ask twice").click();
    await role("alertdialog", "Last").waitFor();
    await focus(button("Cancel"));
    await button("Accept").focus();
    await key("Enter");
    await gone(confirm);
    equal(await results(), ["First false", "Last true"], "Answers");
  },
  { query: "promise" },
);
test(
  "confirm-busy",
  "confirm",
  1,
  "Erase → Escape → outside → reject → retry",
  async ({ open, key, page, button, confirm, results, change, gone }) => {
    await open("confirm");
    await button("Erase").click();
    await key("Escape");
    await page.mouse.click(8, 8);
    check(await confirm.isVisible(), "Closed while busy");
    equal(await results(), [], "Premature answer");
    await change("retry");
    await page.getByText("Try again", { exact: true }).waitFor();
    await button("Erase").click();
    await gone(confirm);
    equal(await results(), ["true"], "Answer after retry");
  },
  { query: "wait" },
);
test(
  "dialog-busy",
  "dialog",
  1,
  "Open editor → become busy → Escape, outside and Close",
  async ({ open, key, page, dialog, button, results, change }) => {
    await open("dialog");
    await change("busy");
    await key("Escape");
    await page.mouse.click(8, 8);
    const close = button("Close");
    if (await close.isVisible()) await close.click({ force: true });
    check((await dialog.isVisible()) && (await within(dialog)), "Busy modal closed or lost focus");
    equal(await results(), [], "Busy dismissal");
  },
  { query: "outside" },
);
test(
  "dialog-controlled",
  "dialog",
  2,
  "Keep open after Escape, outside and close button",
  async ({ open, key, page, dialog, button, results }) => {
    await open("dialog");
    await key("Escape");
    await page.mouse.click(8, 8);
    await button("Close").click();
    check(await dialog.isVisible(), "Closed without permission");
    equal(await results(), ["escape", "outside", "close-button"], "Close reasons");
  },
  { query: "outside&hold" },
);
for (const row of [false, true]) {
  const suffix = row ? "-row" : "",
    query = row ? "row&part=dialog" : "";
  test(
    `stack-menu${suffix}`,
    "menu",
    1,
    "Actions → Enter → End → Enter → Escape",
    async ({ open, key, visible, dialog, gone, focus, controls, results }) => {
      await open("menu");
      await key("End", "Enter");
      await visible(dialog);
      equal(await results(), ["from Actions"], "Focus before action");
      await key("Escape");
      await gone(dialog);
      await focus(controls.menu);
    },
    { query: row ? "row&part=menu" : "" },
  );
  for (const part of ["select", "combo"] as const) {
    test(
      `stack-${part}${suffix}`,
      "layer",
      1,
      `Open editor → open ${part} → Escape → Escape`,
      async ({ open, key, list, dialog, gone, focus, controls, role }) => {
        await open("dialog");
        await open(part, part === "combo" ? "ArrowDown" : "Enter");
        await hit(role("option", "Apricot"));
        await key("Escape");
        await gone(list);
        check(await dialog.isVisible(), "Escape dismissed editor");
        await focus(controls[part]);
        await key("Escape");
        await gone(dialog);
        await focus(controls.dialog);
      },
      { query },
    );
  }
  for (const nested of ["confirm", "dialog"] as const) {
    test(
      `stack-${nested}${suffix}`,
      "layer",
      1,
      `Open editor → ${nested === "confirm" ? "Remove" : "More"} → Escape twice`,
      async ({ open, key, button, role, dialog, confirm, gone, visible, focus, controls }) => {
        await open("dialog");
        const opener = button(nested === "dialog" ? "More" : "Remove");
        await opener.focus();
        await key("Enter");
        const top = nested === "dialog" ? role("dialog", "Details") : confirm;
        await visible(top);
        await focus(nested === "dialog" ? top : button("Cancel"));
        await key("Escape");
        await gone(top);
        await visible(dialog);
        await focus(opener);
        await key("Escape");
        await gone(dialog);
        await focus(controls.dialog);
      },
      { query },
    );
  }
  test(
    `stack-toast${suffix}`,
    "toast",
    1,
    "Editor → Remove → notify → F6 → Escape → F6 → Tab past toast",
    async ({ open, button, key, confirm, page, role, visible, gone, focus }) => {
      await open("dialog");
      await button("Remove").focus();
      await key("Enter");
      await visible(confirm);
      const alert = role("alert").filter({ hasText: "Save failed" });
      for (const dismiss of [true, false]) {
        await page.evaluate(() => window.lab.notify("danger"));
        await visible(alert);
        // Where the last one was, an empty box takes every press for 400ms.
        await page.waitForTimeout(450);
        await hit(button("Undo"));
        await key("F6");
        check(await within(alert), "F6 did not reach toast over confirmation");
        if (dismiss) {
          await key("Escape");
          await gone(alert);
          await focus(button("Cancel"));
        } else {
          await button("Dismiss").focus();
          await key("Tab");
          check(await within(confirm), "Tab did not return to confirmation");
        }
      }
    },
    { query },
  );
}
test(
  "toast-cycle",
  "toast",
  2,
  "Notify twice → F6 twice → F6 → Escape twice",
  async ({ open, page, key, controls, focus, role, settle }) => {
    await open("toast");
    await page.evaluate(() => window.lab.notify("warning"));
    await settle();
    await key("F6");
    check((await within(role("alert"))) || (await within(role("status"))), "No toast focused");
    await key("F6");
    await focus(controls.toast);
    await key("F6", "Escape");
    await settle();
    check(await within(role("alert").or(role("status"))), "Next toast lost focus");
    await key("Escape");
    await focus(controls.toast);
  },
);
test(
  "toast-action",
  "toast",
  1,
  "Open editor with outside dismissal → notify → click Undo",
  async ({ open, page, button, dialog, results }) => {
    await open("dialog");
    await page.evaluate(() => window.lab.notify("danger"));
    await button("Undo").waitFor();
    // It takes a press only once it has stood still.
    await page.waitForTimeout(450);
    await button("Undo").click();
    check(await dialog.isVisible(), "Toast press dismissed dialog");
    equal(await results(), ["undo"], "Toast action");
  },
  { query: "outside" },
);
test(
  "toast-pause",
  "toast",
  2,
  "Focus an info toast for 4.2 seconds → leave it",
  async ({ page, button, key, role, settle }) => {
    const start = button("Notify");
    await start.focus();
    await page.evaluate(() => window.lab.notify("info"));
    await settle();
    await key("F6");
    await page.waitForTimeout(4200);
    check(
      (await role("status").isVisible()) && !(await active(start)),
      "Toast disappeared while focused",
    );
    await key("F6");
    await role("status").waitFor({ state: "hidden", timeout: 5000 });
  },
  { query: "plain" },
);

test(
  "extended-outside-list",
  "layer",
  1,
  "Open editor with outside dismissal → expand Fruit → press empty corner",
  async ({ open, page, dialog, list, gone, results }) => {
    await open("dialog");
    await open("select");
    await page.mouse.click(9, 9);
    await gone(list);
    check(await dialog.isVisible(), "One outside press dismissed both layers");
    equal(await results(), [], "Outside press escaped list");
  },
  { query: "outside&row&part=dialog" },
);

test(
  "extended-toast-overflow",
  "toast",
  2,
  "Queue four problems → dismiss the visible three → check deferred problem",
  async ({ page, role, button, settle }) => {
    await page.evaluate(() => {
      for (let i = 0; i < 4; i++) window.lab.notify("danger");
    });
    await settle();
    for (const count of [3, 3, 2, 1]) {
      equal(await role("alert").count(), count, "Visible problems");
      // One that has left keeps its place for a moment, and the others then have to stand still.
      await page.waitForTimeout(900);
      await button("Dismiss").first().click();
      await settle();
    }
    equal(await role("alert").count(), 0, "Dismissed problems");
  },
  { query: "part=toast&row" },
);
