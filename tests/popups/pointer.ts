import { check, equal, hit, insideView, rect, test, within } from "./check";

for (const part of ["dialog", "confirm"] as const) {
  test(
    `${part}-outside`,
    part,
    1,
    `Open ${part} → click Outside`,
    async ({ open, page, confirm, gone, dialog, results, settle }) => {
      await open(part);
      await page.mouse.click(10, 10);
      await settle();
      if (part === "confirm") await gone(confirm);
      else
        check(
          (await dialog.isVisible()) && (await within(dialog)),
          "Background click closed the editor or took focus",
        );
      equal(await results(), part === "confirm" ? ["false"] : [], "Background click");
    },
  );
  for (const kind of ["drag", "right"]) {
    test(
      `${part}-${kind}`,
      "pointer",
      2,
      `Open ${part} → ${kind === "drag" ? "press title, release outside" : "right-click outside"}`,
      async ({ open, page, dialog, confirm, results, settle }) => {
        await open(part);
        const modal = part === "confirm" ? confirm : dialog;
        if (kind === "drag") {
          const title = await rect(
            modal.getByText(part === "confirm" ? "Remove fruit?" : "Editor", { exact: true }),
          );
          await page.mouse.move(title.x + 2, title.y + 2);
          await page.mouse.down();
          await page.mouse.move(10, 10, { steps: 6 });
          await page.mouse.up();
        } else await page.mouse.click(10, 10, { button: "right" });
        await settle();
        check(await modal.isVisible(), "Dismissed without a primary outside press");
        equal(await results(), [], "Unexpected action");
      },
      { query: "outside" },
    );
  }
}
// A press that opens a list may end on an item that was not there when it began.
for (const [kind, width] of [
  ["sheet", 420],
  ["wide-sheet", 700],
  ["beside", 1024],
] as const) {
  for (const jitter of [0, 4]) {
    for (const input of ["mouse", "touch", "pen"] as const) {
      test(
        `menu-held-${kind}-${input}-${jitter}`,
        "pointer",
        1,
        `Hold ${input} on a menu button at the bottom for 400 ms, moving ${jitter}px → release`,
        async ({ page, controls, menu, results, settle }) => {
          const from = await rect(controls.menu);
          const [x, y] = [from.x + from.width / 2, from.y + from.height / 2];
          if (input === "mouse") {
            await page.mouse.move(x, y);
            await page.mouse.down();
            await menu.waitFor();
            await page.waitForTimeout(400);
            if (jitter) await page.mouse.move(x + jitter, y - jitter, { steps: 3 });
            await page.mouse.up();
          } else {
            const cdp = await page.context().newCDPSession(page);
            const at = (dx: number) => ({ x: x + dx, y: y - dx });
            if (input === "touch") {
              const touch = (type: "touchStart" | "touchMove" | "touchEnd", dx: number) =>
                cdp.send("Input.dispatchTouchEvent", {
                  type,
                  touchPoints: type === "touchEnd" ? [] : [at(dx)],
                });
              await touch("touchStart", 0);
              await page.waitForTimeout(400);
              if (jitter) await touch("touchMove", jitter);
              await touch("touchEnd", 0);
            } else {
              const pen = { button: "left", clickCount: 1, pointerType: "pen" } as const;
              await cdp.send("Input.dispatchMouseEvent", {
                type: "mousePressed",
                ...at(0),
                ...pen,
              });
              await page.waitForTimeout(400);
              if (jitter) {
                const moved = { ...at(jitter), ...pen, buttons: 1 };
                await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", ...moved });
              }
              await cdp.send("Input.dispatchMouseEvent", {
                type: "mouseReleased",
                ...at(jitter),
                ...pen,
              });
            }
            await cdp.detach();
          }
          await settle();
          equal(await results(), [], "Releasing the press that opened it chose an item");
          if (input !== "touch") check(await menu.isVisible(), "The menu closed again");
        },
        {
          query: "part=menu&edge=se",
          width,
          touch: input === "touch",
          chromium: input !== "mouse",
        },
      );
    }
  }
}
test(
  "menu-drag-sheet",
  "pointer",
  1,
  "Hold a menu button in a narrow window → drag over the sheet's items → release",
  async ({ page, controls, menu, role, results, settle }) => {
    const from = await rect(controls.menu);
    await page.mouse.move(from.x + 5, from.y + 5);
    await page.mouse.down();
    await menu.waitFor();
    await page.waitForTimeout(300);
    const item = await rect(role("menuitem", "Apple"));
    await page.mouse.move(item.x + 20, item.y + 10, { steps: 4 });
    await page.mouse.up();
    await settle();
    equal(await results(), [], "Releasing over a sheet chose an item");
  },
  { query: "part=menu", width: 420 },
);
for (const part of ["menu", "select"] as const) {
  test(
    `${part}-drag-choose`,
    "pointer",
    2,
    `Press ${part} → drag to Apple → release`,
    async ({ page, controls, menu, list, role, results, settle }) => {
      const from = await rect(controls[part]);
      await page.mouse.move(from.x + 5, from.y + 5);
      await page.mouse.down();
      await (part === "menu" ? menu : list).waitFor();
      await page.waitForTimeout(300);
      const item = await rect(role(part === "menu" ? "menuitem" : "option", "Apple"));
      await page.mouse.move(item.x + 20, item.y + 10, { steps: 4 });
      await page.mouse.up();
      await settle();
      equal(await results(), [part === "menu" ? "Apple" : "select 2"], "Release over an item");
    },
    { query: `part=${part}` },
  );
}
for (const part of ["menu", "select", "combo"] as const) {
  const k = part === "combo" ? "ArrowDown" : "Enter";
  test(
    `${part}-pointer`,
    part,
    1,
    `Click ${part} → press Apple → release outside → reopen → click Apple`,
    async ({ controls, page, role, results, settle, menu, list, gone }) => {
      const popup = part === "menu" ? menu : list;
      await controls[part].click();
      await popup.waitFor();
      const apple = role(part === "menu" ? "menuitem" : "option", "Apple");
      await apple.hover();
      await page.mouse.down();
      await page.mouse.move(8, 8, { steps: 5 });
      await page.mouse.up();
      await settle();
      equal(await results(), [], "Drag committed a choice");
      if (await popup.isVisible()) {
        await page.mouse.click(225, 15);
        await gone(popup);
      }
      await controls[part].click();
      await apple.click();
      await gone(popup);
      equal(
        await results(),
        [part === "menu" ? "Apple" : part === "select" ? "select 2" : "pick 2"],
        "Click",
      );
    },
  );
  for (const edge of ["nw", "ne", "sw", "se"]) {
    test(
      `${part}-edge-${edge}`,
      "layout",
      2,
      `Open ${part} at ${edge} viewport corner inside clipped row`,
      async ({ open, menu, list, role, page, controls }) => {
        await open(part, k);
        await page.waitForTimeout(150);
        const popup = part === "menu" ? menu : list;
        await insideView(popup);
        await hit(role(part === "menu" ? "menuitem" : "option", "Apple"));
        if (part === "select" && edge.startsWith("s")) {
          const box = await rect(popup);
          check(
            box.y + box.height <= (await rect(controls.select)).y + 1,
            "Picker did not turn up",
          );
        }
      },
      { query: `part=${part}&edge=${edge}&row` },
    );
  }
  for (const move of ["page", "row", "opener"]) {
    test(
      `${part}-move-${move}`,
      "layout",
      2,
      `Open ${part} → move ${move} while still visible`,
      async ({ open, controls, menu, list, page, change, role }) => {
        await open(part, k);
        const target = controls[part];
        const before = await rect(target);
        if (move === "opener") await change("move");
        else if (move === "row") await page.locator("#anchor").evaluate((e) => (e.scrollTop = 32));
        else await page.evaluate(() => window.scrollBy(0, 75));
        await page.waitForTimeout(230);
        const after = await rect(target);
        check(Math.abs(after.y - before.y) > 20, "Fixture did not move");
        const popup = part === "menu" ? menu : list;
        const box = await rect(popup);
        const gap = Math.min(
          Math.abs(box.y + box.height - after.y),
          Math.abs(after.y + after.height - box.y),
        );
        check(
          gap < 20 && box.x < after.x + after.width && box.x + box.width > after.x,
          `Popup detached, vertical gap ${Math.round(gap)}px`,
        );
        await hit(role(part === "menu" ? "menuitem" : "option", "Apple"));
      },
      { query: `part=${part}${move === "row" ? "&row" : ""}` },
    );
  }
}
for (const scale of [2, 4]) {
  for (const part of ["dialog", "confirm", "menu", "select", "combo", "toast"] as const) {
    test(
      `${part}-zoom-${scale}`,
      "layout",
      2,
      `Open ${part} at ${scale * 100}% equivalent (${1280 / scale}px)`,
      async ({ open, dialog, menu, confirm, list, role, page, button }) => {
        await open(part, part === "combo" ? "ArrowDown" : "Enter");
        await page.waitForTimeout(220);
        const popup = { dialog, confirm, select: list, combo: list, menu, toast: role("alert") }[
          part
        ];
        await insideView(popup);
        const control = {
          dialog: button("Done"),
          confirm: button("Cancel"),
          select: role("option", "Apricot"),
          combo: role("option", "Apricot"),
          menu: role("menuitem", "Apricot"),
          toast: button("Undo"),
        }[part];
        await hit(control);
        check(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          "Page scrolls sideways",
        );
      },
      { query: `part=${part}`, width: 1280 / scale, height: 1024 / scale, scale },
    );
  }
}
for (const part of ["menu", "select", "combo", "dialog", "confirm", "toast"] as const) {
  test(
    `${part}-touch`,
    "target",
    2,
    `Tap ${part} at 390px with a coarse pointer`,
    async ({ page, controls, menu, role, button, settle }) => {
      check(
        await page.evaluate(() => matchMedia("(pointer: coarse)").matches),
        "Engine did not emulate coarse input",
      );
      const trigger = controls[part];
      if (part === "select") {
        check((await rect(trigger)).height >= 44, "Native trigger shorter than 44px");
        equal(await trigger.evaluate((e) => getComputedStyle(e).fontSize), "16px", "Input font");
        await trigger.selectOption("2");
        equal(await trigger.inputValue(), "2", "Native selection");
        return;
      }
      await trigger.tap();
      const target = {
        menu: role("menuitem", "Apricot"),
        combo: role("option", "Apple"),
        dialog: button("Close"),
        confirm: button("Cancel"),
        toast: button("Undo"),
      }[part];
      await target.waitFor();
      await settle();
      await page.waitForTimeout(260);
      const r = await rect(target);
      const size = part === "menu" ? 48 : 44;
      await hit(target);
      // A button can extend its hit area beyond its box. Sample whole CSS pixels
      // because engines round fractional hit-test coordinates differently.
      const [width, height] = await target.evaluate((e, size) => {
        const b = e.getBoundingClientRect();
        const x = Math.floor(b.left + b.width / 2),
          y = Math.floor(b.top + b.height / 2);
        function span(dx: number, dy: number) {
          let count = 1;
          for (const sign of [-1, 1]) {
            for (let i = 1; i <= size; i++) {
              if (!e.contains(document.elementFromPoint(x + dx * i * sign, y + dy * i * sign)))
                break;
              count++;
            }
          }
          return count;
        }
        return [span(1, 0), span(0, 1)] as const;
      }, size);
      check(
        width >= size && height >= size,
        `Hit target under ${size}px (box ${Math.round(r.width)}×${Math.round(r.height)}, hit ${width}×${height})`,
      );
      if (part === "menu") {
        const box = await rect(menu);
        check(
          box.width >= 389 && box.y + box.height >= 843,
          "Menu is not a full-width bottom sheet",
        );
      }
      await target.tap();
    },
    { query: `part=${part}&native`, touch: true, width: 390, height: 844 },
  );
}
test(
  "touch-keyboard",
  "layout",
  2,
  "Focus Search → type ap → shrink viewport to 390×354",
  async ({ page, controls, list, focus, role }) => {
    await controls.combo.tap();
    await controls.combo.fill("ap");
    await list.waitFor();
    await page.setViewportSize({ width: 390, height: 354 });
    await page.waitForTimeout(220);
    await insideView(list);
    await focus(controls.combo);
    await hit(role("option", "Apple"));
    equal(await controls.combo.inputValue(), "ap", "Query");
    await page.setViewportSize({ width: 390, height: 844 });
  },
  { query: "part=combo", touch: true, width: 390, height: 844 },
);
test(
  "touch-background",
  "dialog",
  2,
  "Swipe the page behind an open editor, then after closing",
  async ({ page, open, key, gone, dialog }) => {
    const session = await page.context().newCDPSession(page);
    async function swipe() {
      await session.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x: 12, y: 170 }],
      });
      for (let y = 150; y >= 30; y -= 15) {
        await session.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x: 12, y }],
        });
        await page.waitForTimeout(25);
      }
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await page.waitForTimeout(200);
    }
    await open("dialog");
    await swipe();
    equal(await page.evaluate(() => scrollY), 0, "Background scroll while modal");
    await key("Escape");
    await gone(dialog);
    await swipe();
    check(await page.evaluate(() => scrollY > 5), "Swipe failed after close");
  },
  { touch: true, width: 390, height: 844, chromium: true },
);
test(
  "touch-pinch",
  "layout",
  2,
  "Open editor → pinch out → dismiss",
  async ({ page, open, dialog, key, gone }) => {
    const session = await page.context().newCDPSession(page);
    await open("dialog");
    const start = await page.evaluate(() => visualViewport?.scale ?? 1);
    for (let i = 0; i <= 8; i++) {
      const distance = 40 + 10 * i;
      await session.send("Input.dispatchTouchEvent", {
        type: i ? "touchMove" : "touchStart",
        touchPoints: [
          { x: 190 - distance, y: 330, id: 1 },
          { x: 190 + distance, y: 330, id: 2 },
        ],
      });
      await page.waitForTimeout(24);
    }
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForFunction((before) => (visualViewport?.scale ?? 1) > before * 1.2, start);
    check(await within(dialog), "Pinch lost modal focus");
    await key("Escape");
    await gone(dialog);
  },
  { touch: true, width: 390, height: 844, chromium: true },
);
