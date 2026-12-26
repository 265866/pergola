import { check, equal, type Lab, rect, test } from "./check";

/** Things that change while a popup is open, or open together. Each case has a page in scenes.tsx. */
const change = ({ page }: Lab) => page.evaluate(() => window.lab.change("busy"));

/** What has focus, or what the field with focus points at. "nothing" when that is gone. */
const current = ({ page }: Lab) =>
  page.evaluate(() => {
    const { activeElement: now } = document;
    const id = now?.getAttribute("aria-activedescendant");
    if (id) return document.getElementById(id)?.textContent?.trim() ?? "a missing id";
    if (!now || now === document.body) return "nothing";
    return now.getAttribute("aria-label") ?? now.textContent?.trim() ?? "";
  });

for (const scene of ["other-menu", "other-item"]) {
  test(
    `held-replaced-${scene}`,
    "pointer",
    1,
    "Hold a menu button → another item takes the menu's place → release over it",
    async (l) => {
      const { page, button, menu, role, results, settle } = l;
      const from = await rect(button("Actions"));
      await page.mouse.move(from.x + 5, from.y + 5);
      await page.mouse.down();
      await menu.waitFor();
      await change(l);
      const item = await rect(role("menuitem", "Delete"));
      await page.waitForTimeout(250);
      await page.mouse.move(item.x + 20, item.y + 8, { steps: 4 });
      await page.mouse.up();
      await settle();
      equal(await results(), [], "A press of another menu chose this item");
    },
    { query: `scene=${scene}` },
  );
}
for (const [scene, chosen] of [
  ["held-replaced", []],
  ["held-renamed", []],
  ["held-moved", []],
  ["held-redrawn", ["Retry"]],
] as const) {
  test(
    `${scene}-under-pointer`,
    "pointer",
    1,
    "Hold a menu button → move onto Retry → the items are drawn anew → release without moving",
    async (l) => {
      const { page, button, menu, role, results, settle } = l;
      const from = await rect(button("Actions"));
      await page.mouse.move(from.x + 5, from.y + 5);
      await page.mouse.down();
      await menu.waitFor();
      const item = await rect(role("menuitem", "Retry"));
      await page.mouse.move(item.x + 20, item.y + 8, { steps: 4 });
      await page.waitForTimeout(260);
      await change(l);
      await settle();
      await page.mouse.up();
      await settle();
      equal(await results(), chosen, "Choice");
    },
    { query: `scene=${scene}` },
  );
}
/** Presses a control, moves onto Delete, and rests there. */
async function rest({ page, role, settle }: Lab, part: "menu" | "select" | "combo") {
  const from = await rect(part === "menu" ? role("button") : role("combobox"));
  await page.mouse.move(from.x + 5, from.y + 5);
  await page.mouse.down();
  const item = page.locator('[role^="menuitem"], [role="option"]').last();
  const at = await rect(item);
  await page.mouse.move(at.x + 20, at.y + 8, { steps: 4 });
  await page.waitForTimeout(260);
  await settle();
  return { x: at.x + 20, y: at.y + 8 };
}
for (const [scene, turns, chosen] of [
  ["menu-same", 1, ["Delete"]],
  ["menu-busy-freed", 1, []],
  ["menu-blocked-freed", 1, []],
  ["menu-busy-between", 2, []],
  ["menu-blocked-between", 2, []],
  ["menu-label-between", 2, []],
  ["menu-danger", 1, []],
  ["menu-icon", 1, []],
  ["menu-href", 1, []],
  ["menu-link-made", 1, []],
  ["menu-download", 1, []],
  ["menu-external", 1, []],
  ["menu-heading", 1, []],
  ["menu-note", 1, []],
  ["menu-neighbor", 1, []],
  ["menu-name", 1, []],
  ["menu-choice", 1, []],
  ["select-freed", 1, []],
  ["select-content", 1, []],
  ["select-group", 1, []],
  ["select-field", 1, []],
  ["combo-freed", 1, []],
  ["combo-content", 1, []],
  ["combo-group", 1, []],
  ["combo-field", 1, []],
] as const) {
  const part = scene.startsWith("menu") ? "menu" : scene.startsWith("select") ? "select" : "combo";
  // With a move of one pixel after the change too: that is a hand that shakes, and no choice.
  for (const shake of [0, 1]) {
    test(
      `held-${scene}${shake ? "-shake" : ""}`,
      "pointer",
      1,
      `Hold a ${part} → rest on Delete → what it offers changes → ${shake ? "move by 1px → " : ""}release`,
      async (l) => {
        const { page, results, settle } = l;
        const at = await rest(l, part);
        const before = page.url();
        for (let turn = 0; turn < turns; turn += 1) await change(l);
        await settle();
        if (shake) await page.mouse.move(at.x + 1, at.y);
        await page.mouse.up();
        await settle();
        equal(await results(), chosen, "Choice");
        equal(page.url(), before, "Address");
      },
      { query: `scene=held-${scene}` },
    );
  }
}
test(
  "held-menu-arrives",
  "pointer",
  1,
  "Hold a menu → rest on a note → Delete comes there → move by 1px → release",
  async (l) => {
    const { page, button, menu, results, settle } = l;
    const from = await rect(button("Actions"));
    await page.mouse.move(from.x + 5, from.y + 5);
    await page.mouse.down();
    await menu.waitFor();
    const note = await rect(menu.getByText("Signed in"));
    await page.mouse.move(note.x + 10, note.y + 10, { steps: 4 });
    await page.waitForTimeout(260);
    await change(l);
    await settle();
    await page.mouse.move(note.x + 11, note.y + 10);
    await page.mouse.up();
    await settle();
    equal(await results(), [], "An item that came under the pointer was chosen");
  },
  { query: "scene=held-menu-arrives" },
);
for (const how of ["moved", "back"] as const) {
  test(
    `held-menu-place-${how}`,
    "pointer",
    1,
    `Hold a menu → rest on Delete → the menu moves by 6px${how === "back" ? " and back" : ""} → release`,
    async (l) => {
      const { page, results, settle } = l;
      await rest(l, "menu");
      const shift = (by: number) =>
        page.evaluate((top) => {
          const anchor = document.getElementById("anchor");
          if (anchor) Object.assign(anchor.style, { position: "relative", top: `${top}px` });
          dispatchEvent(new Event("resize"));
        }, by);
      await shift(6);
      await settle();
      if (how === "back") await shift(0);
      await settle();
      await page.mouse.up();
      await settle();
      equal(await results(), [], "Choice");
    },
    { query: "scene=held-menu-same" },
  );
}
test(
  "held-menu-changed-first",
  "pointer",
  2,
  "Hold a menu → Delete turns free → move onto it → release",
  async (l) => {
    const { page, role, results, settle } = l;
    const from = await rect(role("button"));
    await page.mouse.move(from.x + 5, from.y + 5);
    await page.mouse.down();
    await role("menu").waitFor();
    await change(l);
    const item = await rect(role("menuitem", "Delete"));
    await page.waitForTimeout(260);
    await page.mouse.move(item.x + 20, item.y + 8, { steps: 4 });
    await page.mouse.up();
    await settle();
    equal(await results(), ["Delete"], "Choice");
  },
  { query: "scene=held-menu-busy-freed" },
);
test(
  "held-cancelled",
  "pointer",
  1,
  "Hold a menu button → the window loses focus, or another button is let go → no choice",
  async ({ page, button, menu, role, results, settle, key }) => {
    for (const how of ["blur", "other-button", "escape"] as const) {
      const from = await rect(button("Actions"));
      await page.mouse.move(from.x + 5, from.y + 5);
      await page.mouse.down();
      await menu.waitFor();
      const item = await rect(role("menuitem", "Two"));
      await page.waitForTimeout(250);
      if (how === "blur") await page.evaluate(() => window.dispatchEvent(new Event("blur")));
      if (how === "escape") {
        await key("Escape");
        await menu.waitFor({ state: "hidden" });
      }
      await page.mouse.move(item.x + 20, item.y + 8, { steps: 4 });
      if (how === "other-button") {
        await page.evaluate(
          ([x, y]) =>
            document.elementFromPoint(x ?? 0, y ?? 0)?.dispatchEvent(
              new MouseEvent("mouseup", {
                bubbles: true,
                button: 2,
                clientX: x ?? 0,
                clientY: y ?? 0,
              }),
            ),
          [item.x + 20, item.y + 8],
        );
        await settle();
        equal(await results(), [], "The other button chose an item");
        await page.mouse.move(2, 2);
      }
      await page.mouse.up();
      await settle();
      equal(await results(), [], `Release after ${how} chose an item`);
      if (await menu.isVisible()) await key("Escape");
      await menu.waitFor({ state: "hidden" });
    }
  },
  { query: "scene=menu-items" },
);
test(
  "menu-link-busy",
  "menu",
  1,
  "Open a menu by key → focus a link → it turns busy → Down",
  async (l) => {
    const { button, key, menu, settle } = l;
    await button("Actions").focus();
    await key("Enter", "ArrowDown");
    equal(await current(l), "Open", "Focus before the change");
    await change(l);
    await settle();
    equal(await current(l), "Open", "Focus after the item was drawn anew");
    await key("ArrowDown");
    equal(await current(l), "Last", "Down after the change");
    check(await menu.isVisible(), "The menu closed");
  },
  { query: "scene=menu-link-busy" },
);
for (const part of ["menu", "select"] as const) {
  test(
    `${part}-item-removed`,
    part,
    1,
    `Open ${part} by key → End → that item goes → Up → Enter`,
    async (l) => {
      const { button, role, key, settle, results } = l;
      await (part === "menu" ? button("Actions") : role("combobox", "Fruit")).focus();
      await key("ArrowDown", "End");
      equal(await current(l), "Three", "Focus before the change");
      await change(l);
      await settle();
      equal(await current(l), "Two", "Focus after its item went");
      await key("ArrowUp");
      equal(await current(l), "One", "Up after the change");
      await key("Enter");
      equal(await results(), ["One"], "Choice after the change");
    },
    { query: `scene=${part}-items` },
  );
}
test(
  "combo-grouped-ids",
  "combo",
  1,
  "Open a grouped list with values 0, 1, 2 and popup → Down through all",
  async (l) => {
    const { page, role, key, list } = l;
    await role("combobox", "Search").focus();
    await key("ArrowDown");
    await list.waitFor();
    const twice = await page.evaluate(() => {
      const ids = [...document.querySelectorAll("[id]")].map(({ id }) => id);
      return ids.filter((id, index) => ids.indexOf(id) !== index);
    });
    equal(twice, [], "Ids used twice");
    const heard = [];
    for (let turn = 0; turn < 4; turn += 1) {
      await key("ArrowDown");
      heard.push(await current(l));
    }
    equal(heard, ["Alpha", "Beta", "Gamma", "Delta"], "What the field points at");
    const groups = await role("group").evaluateAll((all) =>
      all.map(
        (one) => document.getElementById(one.getAttribute("aria-labelledby") ?? "")?.textContent,
      ),
    );
    equal(groups, ["First", "Second"], "Names of the groups");
  },
  { query: "scene=grouped" },
);
test(
  "combo-new-options",
  "combo",
  1,
  "Type par → as many other options come → Enter",
  async (l) => {
    const { role, key, list, settle, results } = l;
    await role("combobox", "Search").focus();
    await role("combobox", "Search").pressSequentially("par");
    await list.waitFor();
    equal(await current(l), "Parting", "First match");
    await change(l);
    await settle();
    equal(await current(l), "Paris", "First of the new matches");
    await key("Enter");
    equal(await results(), ["Paris"], "Choice");
    check(
      (await role("combobox", "Search").getAttribute("aria-activedescendant")) === null,
      "The closed field points at an option",
    );
  },
  { query: "scene=server-search" },
);
test(
  "combo-keeps-lit",
  "combo",
  1,
  "Type par → Down to Parade → it moves in the list → Enter",
  async (l) => {
    const { role, key, list, settle, results } = l;
    await role("combobox", "Search").pressSequentially("par");
    await list.waitFor();
    await key("ArrowDown");
    equal(await current(l), "Parade", "Before the change");
    await change(l);
    await settle();
    equal(await current(l), "Parade", "After it moved");
    await key("Enter");
    equal(await results(), ["Parade"], "Choice");
  },
  { query: "scene=server-moves" },
);
for (const part of ["combo", "select"] as const) {
  test(
    `${part}-regrouped`,
    part,
    1,
    "Go to Parade, the last → it moves up to another group → Enter",
    async (l) => {
      const { role, key, settle, results } = l;
      if (part === "combo") {
        await role("combobox", "Search").pressSequentially("par");
        await key("ArrowUp");
      } else {
        await role("combobox", "Fruit").focus();
        await key("ArrowDown", "End");
      }
      equal(await current(l), "Parade", "Before the change");
      await change(l);
      await settle();
      equal(await current(l), "Parade", "After it moved");
      await key("Enter");
      equal(await results(), ["a"], "Choice");
    },
    { query: `scene=${part === "combo" ? "regrouped" : "regrouped-select"}` },
  );
}
for (const [scene, first, second] of [
  ["two-dialogs", "Dialog 1", "Dialog 2"],
  ["dialog-question", "Dialog 1", "Question 2"],
] as const) {
  test(
    `${scene}-at-once`,
    "layer",
    1,
    "Two dialogs side by side are open from the start → Escape → Escape",
    async (l) => {
      const { page, key, settle, results } = l;
      const box = (name: string) => page.locator(`[role$="dialog"]`, { hasText: name });
      const state = (name: string) =>
        box(name).evaluate((e) => ({
          focus: e.contains(document.activeElement),
          hidden: e.closest('[aria-hidden="true"]') !== null,
        }));
      await box(second).waitFor();
      await settle();
      equal(await state(second), { focus: true, hidden: false }, "The upper one");
      equal(await state(first), { focus: false, hidden: true }, "The lower one");
      await key("Escape");
      await box(second).waitFor({ state: "detached" });
      await settle();
      equal(await results(), ["2"], "First Escape");
      equal(await state(first), { focus: true, hidden: false }, "The lower one, alone");
      await key("Escape");
      equal(await results(), ["2", "1"], "Second Escape");
    },
    { query: `scene=${scene}` },
  );
}
test(
  "lower-dialog-closes",
  "layer",
  1,
  "Two dialogs side by side are open → the lower one closes → Escape",
  async (l) => {
    const { page, dialog, key, settle, results } = l;
    const upper = page.getByRole("dialog", { name: "Dialog 2" });
    const hidden = () =>
      page.evaluate(() => document.querySelector("main")?.closest('[aria-hidden="true"]') !== null);
    await upper.waitFor();
    await change(l);
    await settle();
    check((await dialog.count()) === 0, "Unexpected editor");
    check(
      await upper.evaluate(
        (e) => e.contains(document.activeElement) && !e.closest('[aria-hidden="true"]'),
      ),
      "The upper dialog lost focus or is hidden",
    );
    check(await hidden(), "The page behind can be read");
    await key("Escape");
    await upper.waitFor({ state: "detached" });
    equal(await results(), ["2"], "Escape");
    check(!(await hidden()), "The page stayed hidden");
  },
  { query: "scene=lower-closes" },
);
for (const scene of ["menu-question", "question-menu"]) {
  test(
    `${scene}-at-once`,
    "layer",
    1,
    "A menu and a question side by side are open from the start → press Cancel once",
    async (l) => {
      const { page, button, menu, confirm, results, settle } = l;
      await confirm.waitFor();
      await settle();
      const cancel = await rect(button("Cancel"));
      await page.mouse.click(cancel.x + cancel.width / 2, cancel.y + cancel.height / 2);
      await confirm.waitFor({ state: "detached" });
      equal((await results()).length, 1, "Answers");
      check((await menu.count()) === 0, "The menu is still open");
    },
    { query: `scene=${scene}` },
  );
}
test(
  "menu-in-redrawn-dialog",
  "layer",
  1,
  "Open a menu in a dialog → down to Three → the dialog is drawn again",
  async (l) => {
    const { button, menu, key, settle } = l;
    await button("Actions").focus();
    await key("ArrowDown", "End");
    equal(await current(l), "Three", "Before");
    await change(l);
    await settle();
    check(await menu.isVisible(), "The menu closed");
    equal(await current(l), "Three", "After");
  },
  { query: "scene=menu-in-dialog" },
);
test(
  "nested-at-once",
  "layer",
  1,
  "Two dialogs, one in the other, are open from the start → Escape → Escape",
  async (l) => {
    const { page, role, key, settle, results } = l;
    const inner = role("dialog", "Inner");
    await inner.waitFor();
    await settle();
    check(
      await inner.evaluate((e) => e.contains(document.activeElement)),
      "Focus is not in the inner dialog",
    );
    check(
      await inner.evaluate((e) => e.closest('[aria-hidden="true"]') === null),
      "The inner dialog is hidden",
    );
    const press = await rect(role("button", "In inner"));
    check(
      await page.evaluate(
        ([x, y]) => document.elementFromPoint(x ?? 0, y ?? 0)?.textContent === "In inner",
        [press.x + 5, press.y + 5],
      ),
      "The inner dialog is painted under the outer one",
    );
    await key("Escape");
    await inner.waitFor({ state: "detached" });
    equal(await results(), ["inner"], "First Escape");
    await settle();
    const outer = role("dialog", "Outer");
    check(
      await outer.evaluate(
        (e) => e.contains(document.activeElement) && !e.closest("[aria-hidden]"),
      ),
      "Focus is not back in the outer dialog",
    );
    await key("Escape");
    equal(await results(), ["inner", "outer"], "Second Escape");
  },
  { query: "scene=nested" },
);
test(
  "list-open-in-dialog",
  "layer",
  1,
  "A dialog and a list in it are open from the start → Down → Enter",
  async (l) => {
    const { list, key, settle, results, dialog } = l;
    await list.waitFor();
    await settle();
    check(
      await list.evaluate((e) => e.closest('[aria-hidden="true"]') === null),
      "The list is hidden from screen readers",
    );
    await key("ArrowDown");
    equal(await current(l), "One", "The list answers keys");
    await key("Escape");
    await list.waitFor({ state: "hidden" });
    equal(await results(), [], "Escape closed the dialog and not the list");
    check((await dialog.count()) === 0, "Unexpected editor");
  },
  { query: "scene=list-in-dialog" },
);
test(
  "ask-over-menu",
  "layer",
  1,
  "Open a menu → a question is asked from code → press Cancel once",
  async (l) => {
    const { button, menu, confirm, page, results, settle, focus } = l;
    await button("Actions").click();
    await menu.waitFor();
    await change(l);
    await confirm.waitFor();
    await settle();
    const cancel = await rect(button("Cancel"));
    await page.mouse.click(cancel.x + cancel.width / 2, cancel.y + cancel.height / 2);
    await confirm.waitFor({ state: "detached" });
    equal(await results(), ["false"], "Answer");
    check((await menu.count()) === 0, "The menu is still open");
    await focus(button("Actions"));
  },
  { query: "scene=ask-over-menu" },
);
test(
  "disabled-free",
  "combo",
  1,
  "Suggest → Down to One → it is disabled → Enter",
  async (l) => {
    const { role, key, list, settle, results } = l;
    await role("combobox", "Suggest").focus();
    await key("ArrowDown");
    await list.waitFor();
    await key("ArrowDown");
    equal(await current(l), "One", "Before the change");
    await change(l);
    await settle();
    check((await list.count()) === 0, "The list of a disabled field stayed open");
    await key("ArrowDown", "Enter");
    equal(await results(), [], "A disabled field took a value");
  },
  { query: "scene=disabled-free" },
);
test(
  "disabled-number",
  "keyboard",
  1,
  "Type 25 in Copies → it is disabled → Enter → leave",
  async (l) => {
    const { role, key, settle, results } = l;
    const field = role("spinbutton", "Copies");
    await field.fill("25");
    await change(l);
    await settle();
    await key("Enter", "Escape", "Tab");
    equal(await results(), [], "A disabled field committed a value");
    equal(await field.inputValue(), "25", "What was typed");
  },
  { query: "scene=disabled-number" },
);
test(
  "select-form",
  "select",
  1,
  "Read what a form sends for a Select, by the browser's picker and by the popup",
  async ({ page }) => {
    const sent = await page.evaluate(() =>
      Object.fromEntries(
        [...document.forms].map((form) => [form.id, new FormData(form).getAll("mode")]),
      ),
    );
    for (const kind of ["enabled", "disabled", "blocked"]) {
      equal(sent[`${kind}-always`], ["a"], `${kind}, browser's picker`);
      equal(sent[`${kind}-never`], ["a"], `${kind}, popup`);
    }
  },
  { query: "scene=forms" },
);
