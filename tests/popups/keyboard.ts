import { active, check, equal, hit, test } from "./check";

for (const [k, first] of [
  ["Enter", "Apricot"],
  ["Space", "Apricot"],
  ["ArrowDown", "Apricot"],
  ["ArrowUp", "Edit record"],
] as const) {
  test(
    `menu-open-${k}`,
    "menu",
    2,
    `Actions → ${k} → Escape`,
    async ({ open, focus, role, key, gone, menu, controls }) => {
      await open("menu", k);
      await focus(role("menuitem", first));
      await key("Escape");
      await gone(menu);
      await focus(controls.menu);
    },
  );
}
test(
  "menu-disabled",
  "menu",
  1,
  "Actions → Enter → Down → Enter → Space",
  async ({ open, focus, role, key, results, menu, page }) => {
    await open("menu");
    await key("ArrowDown");
    const blocked = role("menuitem", "Blocked");
    await focus(blocked);
    check(
      (await blocked.isDisabled()) && (await page.getByText("Out of stock").isVisible()),
      "Missing disabled state or visible reason",
    );
    await key("Enter", "Space");
    equal(await results(), [], "Disabled action");
    check(await menu.isVisible(), "Disabled action dismissed the menu");
  },
);
test(
  "menu-navigation-rtl",
  "menu",
  2,
  "RTL Actions → Enter → End → Up → Left → Right → Home → Space",
  async ({ open, focus, role, key, results, gone, menu }) => {
    await open("menu");
    await key("End", "ArrowUp");
    await focus(role("menuitem", "Pear"));
    await key("ArrowLeft", "ArrowRight", "Home", "Space");
    await gone(menu);
    equal(await results(), ["Apricot"], "Selection");
  },
  { query: "rtl" },
);
for (const k of ["Tab", "Shift+Tab"]) {
  test(
    `menu-${k}`,
    "menu",
    2,
    `Actions → Enter → ${k}`,
    async ({ open, key, gone, menu, page, focus }) => {
      await open("menu");
      await key(k);
      await gone(menu);
      if (k === "Shift+Tab" && (await active(page.getByRole("button", { name: "Actions" }))))
        await key(k);
      await focus(
        k === "Tab" ? page.getByRole("combobox", { name: "Fruit" }) : page.locator("#outside"),
      );
    },
  );
}
for (const part of ["menu", "select"] as const) {
  for (const [name, letters, expected] of [
    ["prefix", "app", "Apple"],
    ["repeat", "aa", "Apple"],
    ["accent", "éc", "Éclair"],
  ] as const) {
    test(
      `${part}-type-${name}`,
      part === "menu" ? "type" : "select",
      3,
      `Open ${part} → End → type ${letters} → Enter`,
      async ({ open, key, page, results, settle }) => {
        await open(part);
        await key("End");
        for (const letter of letters) {
          // Playwright has no physical key for é on its US keyboard.
          if (letter === "é")
            await page.evaluate(() => {
              for (const type of ["keydown", "keyup"])
                document.activeElement?.dispatchEvent(
                  new KeyboardEvent(type, { key: "é", bubbles: true, cancelable: true }),
                );
            });
          else await key(letter);
        }
        await settle();
        await key("Enter");
        equal(
          await results(),
          [part === "menu" ? expected : expected === "Apple" ? "select 2" : "select 3"],
          "Typed choice",
        );
      },
    );
  }
  test(
    `${part}-hold`,
    "keyboard",
    2,
    `Open long ${part} → Home → hold Down 40 repeats → Up → Enter`,
    async ({ open, key, page, results, settle, role }) => {
      await open(part);
      await key("Home");
      for (let i = 0; i < 40; i++) await page.keyboard.down("ArrowDown");
      await page.keyboard.up("ArrowDown");
      await key("ArrowUp");
      await settle();
      const position = 39;
      const label = `Fruit ${position - 6}`;
      const item = role(part === "menu" ? "menuitem" : "option", label);
      await hit(item);
      await key("Enter");
      equal(await results(), [part === "menu" ? label : `select ${position}`], "Held key");
    },
    { query: "long" },
  );
}
for (const k of ["ArrowDown", "Enter", "Space"]) {
  test(
    `select-${k}`,
    "select",
    2,
    `Fruit → ${k} → End → Home → End → Space`,
    async ({ open, key, results, focus, controls, gone, list }) => {
      await open("select", k);
      await key("End", "Home", "End", "Space");
      await gone(list);
      equal(await results(), ["select 5"], "Selected value");
      await focus(controls.select);
    },
  );
}
test(
  "select-disabled",
  "select",
  1,
  "Fruit → Enter → press Blocked",
  async ({ open, role, results, page, settle }) => {
    await open("select");
    const blocked = role("option").filter({ hasText: "Blocked" });
    check(await blocked.isDisabled(), "Blocked option reads as enabled");
    const box = await blocked.boundingBox();
    check(box, "Blocked option absent");
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await settle();
    equal(await results(), [], "Blocked selection");
  },
);
test(
  "select-escape",
  "select",
  2,
  "Fruit → Enter → End → Escape",
  async ({ open, key, results, controls, focus, gone, list }) => {
    await open("select");
    await key("End", "Escape");
    await gone(list);
    await focus(controls.select);
    equal(await results(), [], "Escape committed selection");
  },
);
for (const part of ["combo", "select"] as const) {
  test(
    `${part}-blocked`,
    "lifecycle",
    1,
    `Focus disabled ${part} → Down → Enter → Space`,
    async ({ controls, key, focus, list, results }) => {
      const field = controls[part];
      await field.focus();
      await focus(field);
      check(await field.isDisabled(), "Disabled field reads as enabled");
      await key("ArrowDown", "Enter", "Space");
      check(!(await list.isVisible()), "Opened disabled field");
      equal(await results(), [], "Disabled field");
    },
    { query: "blocked" },
  );
  test(
    `${part}-optional-keys`,
    part === "combo" ? "combo" : "select",
    3,
    `Focus ${part} → Alt+Down, Up, PageDown, PageUp, Alt+Up, Tab`,
    async ({ controls, key, notes, list, results, settle, page }) => {
      await controls[part].focus();
      for (const k of ["Alt+ArrowDown", "ArrowUp", "PageDown", "PageUp", "Alt+ArrowUp", "Tab"]) {
        await key(k);
        await settle();
        notes.push(
          k +
            " " +
            ((await list.isVisible()) ? "open" : "closed") +
            " " +
            (await page.evaluate(() => {
              const e = document.activeElement;
              const id = e?.getAttribute("aria-activedescendant");
              return (id ? document.getElementById(id) : e)?.textContent?.slice(0, 28);
            })),
        );
      }
      check(
        !(await list.isVisible()) && !(await active(controls[part])),
        "Tab left list open or did not leave control",
      );
      check(!(await results()).some((v) => v.endsWith(" 1")), "Committed disabled choice");
    },
  );
}
test(
  "combo-search",
  "combo",
  2,
  "Search → type Écl → Enter",
  async ({ controls, key, results, focus, list, gone }) => {
    await controls.combo.fill("Écl");
    await list.waitFor();
    await key("Enter");
    await gone(list);
    equal(await results(), ["pick 3"], "First match");
    await focus(controls.combo);
  },
);
test(
  "combo-picker",
  "combo",
  2,
  "Button picker → Enter → type appl → Enter",
  async ({ open, page, key, results, list, gone, focus, controls }) => {
    await open("combo");
    await page.keyboard.type("appl");
    await key("Enter");
    await gone(list);
    equal(await results(), ["pick 2"], "Button picker");
    await focus(controls.combo);
  },
  { query: "picker" },
);
test(
  "combo-edit",
  "combo",
  2,
  "Search → type app → Home, Right, Delete, End, Left, Backspace",
  async ({ controls, key, page }) => {
    await controls.combo.fill("app");
    await key("Home", "ArrowRight", "Delete", "End", "ArrowLeft", "Backspace");
    equal(await controls.combo.inputValue(), "p", "Native editing");
    equal(
      await page.evaluate(
        () =>
          document.activeElement instanceof HTMLInputElement &&
          document.activeElement.selectionStart,
      ),
      0,
      "Caret",
    );
  },
);
test(
  "combo-arrows",
  "combo",
  2,
  "Search → type a → Down twice → Up → Enter",
  async ({ controls, key, results, list, role, settle }) => {
    await controls.combo.fill("a");
    await list.waitFor();
    await key("ArrowDown", "ArrowDown");
    await settle();
    const options = await role("option").all();
    const index = (await Promise.all(options.map(active))).indexOf(true);
    check(index > 0, "Two Down presses failed to advance the active option");
    const previous = options[index - 1];
    check(previous, "No previous option");
    await key("ArrowUp");
    await settle();
    check(await active(previous), "Up did not return to the previous option");
    const label = await previous.innerText();
    await key("Enter");
    equal(await controls.combo.inputValue(), label, "Confirmed option");
    equal((await results()).length, 1, "Picks");
  },
);
test(
  "combo-restore",
  "combo",
  2,
  "Clear chosen Apricot → Tab",
  async ({ controls, key, settle }) => {
    await controls.combo.fill("");
    await key("Tab");
    await settle();
    equal(await controls.combo.inputValue(), "Apricot", "Restored choice");
  },
  { query: "chosen" },
);
test(
  "combo-free",
  "combo",
  2,
  "Suggest → type ap → Enter → click Apple",
  async ({ controls, key, role, results }) => {
    await controls.free.fill("ap");
    await key("Enter");
    equal(await controls.free.inputValue(), "ap", "Free text");
    await key("ArrowDown");
    await role("option", "Apple").click();
    equal(await controls.free.inputValue(), "2", "Suggestion value");
    equal(await results(), ["free 2"], "Picked suggestion");
  },
);
test(
  "combo-composition",
  "combo",
  1,
  "Search in Editor → type ap → compose Down, Enter and Escape",
  async ({ open, controls, results, dialog, list, settle, focus }) => {
    await open("dialog");
    await controls.combo.fill("ap");
    await list.waitFor();
    const prevented = await controls.combo.evaluate((e) => {
      e.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true, data: "あ" }));
      const prevented = ["ArrowDown", "Enter", "Escape"].filter(
        (key) =>
          !e.dispatchEvent(
            new KeyboardEvent("keydown", {
              key,
              isComposing: true,
              bubbles: true,
              cancelable: true,
            }),
          ),
      );
      e.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: "あ" }));
      return prevented;
    });
    await settle();
    equal(await results(), [], "IME key committed or dismissed");
    check((await dialog.isVisible()) && (await list.isVisible()), "IME dismissed a layer");
    await focus(controls.combo);
    equal(prevented, [], "IME keys consumed");
  },
);
test(
  "combo-ime-native",
  "combo",
  1,
  "Search in Editor → compose ap through Chromium → Enter",
  async ({ page, open, controls, results, dialog, settle }) => {
    await open("dialog");
    await controls.combo.focus();
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.imeSetComposition", { text: "ap", selectionStart: 2, selectionEnd: 2 });
    await settle();
    equal(await controls.combo.inputValue(), "ap", "Composition");
    await cdp.send("Input.dispatchKeyEvent", {
      type: "keyDown",
      key: "Enter",
      code: "Enter",
      windowsVirtualKeyCode: 229,
    });
    await cdp.send("Input.dispatchKeyEvent", {
      type: "keyUp",
      key: "Enter",
      code: "Enter",
      windowsVirtualKeyCode: 229,
    });
    await settle();
    equal(await results(), [], "Composition committed an option");
    check(await dialog.isVisible(), "Composition closed the editor");
    await cdp.detach();
  },
  { chromium: true },
);

test(
  "extended-edit-selection",
  "combo",
  2,
  "Search → type apple → Home → Shift+Right → Delete → End → Shift+Left → Backspace",
  async ({ controls, key }) => {
    await controls.combo.fill("apple");
    await key("Home", "Shift+ArrowRight", "Delete", "End", "Shift+ArrowLeft", "Backspace");
    equal(await controls.combo.inputValue(), "ppl", "Text selection");
  },
);

test(
  "extended-keyboard-disabled",
  "combo",
  1,
  "Search → type Blocked → Down → Enter",
  async ({ controls, list, key, results, role }) => {
    await controls.combo.fill("Blocked");
    await list.waitFor();
    check(
      await role("option").filter({ hasText: "Blocked" }).isDisabled(),
      "Blocked match reads as enabled",
    );
    await key("ArrowDown", "Enter");
    equal(await results(), [], "Keyboard committed disabled match");
  },
);

test(
  "extended-select-closed",
  "select",
  3,
  "Focus collapsed Fruit → type pear",
  async ({ controls, page, settle, list, key, results, notes }) => {
    await controls.select.focus();
    await page.keyboard.type("pear");
    await settle();
    if (await list.isVisible()) await key("Enter");
    const log = await results();
    if (!log.length) notes.push("No collapsed type-ahead (optional APG example)");
    else equal(log.at(-1), "select 5", "Collapsed type-ahead");
  },
);
for (const how of ["button", "input", "select", "menu"] as const) {
  test(
    `${how}-page-keys`,
    how === "select" ? "select" : how === "menu" ? "menu" : "combo",
    2,
    `Open twenty items in ${how} → PageDown twice and once more → PageUp → Enter`,
    async ({ page, key, role, results, settle }) => {
      const control = how === "menu" ? role("button", "Actions") : role("combobox", "Fruit");
      await control.focus();
      await key("ArrowDown");
      await settle();
      const now = () =>
        page.evaluate(() => {
          const { activeElement: e } = document;
          const id = e?.getAttribute("aria-activedescendant");
          return (id ? document.getElementById(id) : e)?.textContent?.trim();
        });
      await key("Home");
      if (how === "input" || how === "button") await key("ArrowDown", "ArrowUp");
      equal(await now(), "Fruit 0", "Start");
      const seen = [];
      for (const k of ["PageDown", "PageDown", "PageDown", "PageUp"]) {
        await key(k);
        seen.push(await now());
      }
      equal(seen, ["Fruit 8", "Fruit 16", "Fruit 19", "Fruit 11"], "Page keys");
      await key("Enter");
      equal(await results(), ["Fruit 11"], "Choice");
    },
    { query: `scene=long-${how}` },
  );
}
test(
  "combo-read-only-space",
  "combo",
  2,
  "Open a short list without a search field → End → Space",
  async ({ key, role, list, results, gone }) => {
    await role("combobox", "Fruit").focus();
    await key("Enter");
    await list.waitFor();
    await key("End", "Space");
    await gone(list);
    equal(await results(), ["Three"], "Choice");
    await key("Space");
    await list.waitFor();
    await key("Home", "Space");
    await gone(list);
    equal(await results(), ["Three", "One"], "Second choice");
  },
  { query: "scene=short-list" },
);
test(
  "combo-search-space",
  "combo",
  2,
  "Open a list with a search field → type a space in it",
  async ({ key, role, list, results, settle }) => {
    await role("combobox", "Fruit").focus();
    await key("Enter");
    await list.waitFor();
    await key("ArrowDown", "Space");
    await settle();
    check(await list.isVisible(), "The space closed the list");
    equal(await results(), [], "Choice");
  },
  { query: "scene=long-button" },
);
test(
  "escape-with-shift",
  "layer",
  2,
  "Open Editor → Shift+Escape, Control+Escape, Alt+Escape → Escape",
  async ({ open, page, dialog, gone, settle, results }) => {
    await open("dialog");
    // Not pressed: a system may keep some of these for itself.
    for (const name of ["shiftKey", "ctrlKey", "altKey", "metaKey"]) {
      const isLeft = await page.evaluate((modifier) => {
        const event = { key: "Escape", bubbles: true, cancelable: true, [modifier]: true };
        return document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", event));
      }, name);
      check(isLeft, `The dialog took Escape with ${name}`);
    }
    await settle();
    check(await dialog.isVisible(), "The dialog closed");
    await page.keyboard.press("Escape");
    await gone(dialog);
    equal(await results(), ["escape"], "Reasons");
  },
  { query: "part=dialog" },
);
