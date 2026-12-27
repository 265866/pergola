import type { Page } from "playwright-core";
import { PNG } from "pngjs";
import { check, equal, type Lab, test } from "./check";

async function tree(page: Page) {
  const session = await page.context().newCDPSession(page);
  const { nodes } = await session.send("Accessibility.getFullAXTree");
  await session.detach();
  const exposed = nodes.filter((n) => !n.ignored);
  const find = (role: string, name?: string) =>
    exposed.filter((n) => n.role?.value === role && (!name || n.name?.value === name));
  const get = (role: string, name?: string) => {
    const matches = find(role, name);
    const n = matches[0];
    check(
      n && matches.length === 1,
      `Expected one ${role} "${name ?? ""}", got ${matches.length}. Names: ${find(role)
        .map((m) => m.name?.value)
        .join(", ")}`,
    );
    return n;
  };
  const prop = (node: (typeof nodes)[number], name: string) =>
    node.properties?.find((p) => p.name === name)?.value;
  const isLive = (node: (typeof nodes)[number]) => {
    let current: typeof node | undefined = node;
    while (current) {
      const mode = prop(current, "live")?.value;
      if (mode) return mode === "polite" || mode === "assertive";
      const parent: string | undefined = current.parentId;
      current = nodes.find((n) => n.nodeId === parent);
    }
    return false;
  };
  return { find, get, prop, isLive };
}
for (const part of ["dialog", "confirm"] as const) {
  test(
    `ax-${part}`,
    "ax",
    1,
    `Open ${part} → inspect accessible name, description and modality`,
    async ({ open, page }) => {
      await open(part);
      const { get, prop } = await tree(page);
      const modal =
        part === "dialog" ? get("dialog", "Editor") : get("alertdialog", "Remove fruit?");
      const failures = [];
      if (prop(modal, "modal")?.value !== true) failures.push("No modal state");
      if (
        modal.description?.value !==
        (part === "dialog" ? "Change the fruit" : "This erases the record.")
      )
        failures.push("Missing message as description");
      check(!failures.length, failures.join(", "));
    },
    { chromium: true },
  );
}
test(
  "ax-background",
  "dialog",
  1,
  "Editor → Remove → inspect accessible buttons → Escape twice",
  async ({ open, button, key, page, confirm, gone, dialog, settle }) => {
    await open("dialog");
    await button("Remove").click();
    await confirm.waitFor();
    await settle();
    const ax = await tree(page);
    ax.get("button", "Cancel");
    for (const label of ["Outside", "Done", "More"])
      check(!ax.find("button", label).length, `${label} exposed through modal`);
    await key("Escape");
    await gone(confirm);
    (await tree(page)).get("button", "Done");
    await key("Escape");
    await gone(dialog);
    (await tree(page)).get("button", "Outside");
  },
  { chromium: true },
);
test(
  "ax-menu",
  "ax",
  1,
  "Actions → Enter → inspect menu and item names and states",
  async ({ open, page }) => {
    await open("menu");
    const { get, prop } = await tree(page);
    const trigger = get("button", "Actions");
    equal(prop(trigger, "expanded")?.value, true, "Expanded");
    equal(prop(trigger, "hasPopup")?.value, "menu", "Popup");
    get("menu", "Actions");
    equal(prop(get("menuitem", "Blocked"), "disabled")?.value, true, "Disabled action");
  },
  { chromium: true },
);
for (const part of ["select", "combo"] as const) {
  test(
    `ax-${part}`,
    "ax",
    1,
    `Open ${part} → inspect controls, selected and disabled options`,
    async ({ open, page, key, settle }) => {
      const label = part === "select" ? "Fruit" : "Search";
      const before = await tree(page);
      equal(before.prop(before.get("combobox", label), "expanded")?.value, false, "Collapsed");
      await open(part, part === "select" ? "Enter" : "ArrowDown");
      const { get, prop, find } = await tree(page);
      const field = get("combobox", label);
      equal(prop(field, "expanded")?.value, true, "Expanded");
      const controls = prop(field, "controls")?.relatedNodes;
      const list = get("listbox");
      check(
        controls?.some((n) => n.backendDOMNodeId === list.backendDOMNodeId),
        "No controls relation to visible listbox",
      );
      const disabled = find("option").find((n) => String(n.name?.value).startsWith("Blocked"));
      check(disabled && prop(disabled, "disabled")?.value, "Missing disabled option state");
      if (part === "select")
        equal(prop(get("option", "Apricot"), "selected")?.value, true, "Current selection");
      await key("ArrowDown");
      await settle();
      const after = await tree(page);
      const linked = after.prop(after.get("combobox", label), "activedescendant")?.relatedNodes;
      check(
        after
          .find("option")
          .some(
            (n) =>
              after.prop(n, "focused")?.value ||
              linked?.some((l) => l.backendDOMNodeId === n.backendDOMNodeId),
          ),
        "Down exposed no active option",
      );
    },
    { chromium: true },
  );
  test(
    `ax-order-${part}`,
    "ax",
    2,
    `Open long ${part} → inspect option order and set size`,
    async ({ open, page, role, notes }) => {
      await open(part, part === "select" ? "Enter" : "ArrowDown");
      const { find } = await tree(page);
      const options = find("option");
      equal(options.length, 156, "Exposed set size");
      equal(options[6]?.name?.value, "Fruit 0", "Seventh exposed option");
      equal(options.at(-1)?.name?.value, "Fruit 149", "Last exposed option");
      // CDP omits the platform position. Check the full AX set and any explicit overrides.
      const wrong = await role("option").evaluateAll((nodes) =>
        nodes.flatMap((n, i) => {
          const position = n.getAttribute("aria-posinset"),
            size = n.getAttribute("aria-setsize");
          return (position !== null && +position !== i + 1) ||
            (size !== null && +size !== nodes.length)
            ? [i]
            : [];
        }),
      );
      equal(wrong, [], "Incorrect position or set size at indices");
      notes.push("AX order and overrides only. No platform ordinal in CDP.");
    },
    { chromium: true, query: "long" },
  );
}
for (const tone of ["info", "danger"] as const) {
  test(
    `ax-toast-${tone}`,
    "status",
    1,
    tone === "danger" ? "Show danger toast over Editor" : "Show info toast",
    async ({ open, page, role, focus, dialog }) => {
      // Over a dialog only a problem shows.
      if (tone === "danger") await open("dialog");
      await page.evaluate((t) => window.lab.notify(t), tone);
      const type = tone === "danger" ? "alert" : "status";
      await role(type).waitFor();
      const { get, prop } = await tree(page);
      equal(
        prop(get(type), "live")?.value,
        tone === "danger" ? "assertive" : "polite",
        "Live priority",
      );
      get("StaticText", tone === "danger" ? "Save failed" : "Saved");
      get("button", "Undo");
      if (tone === "danger") await focus(dialog);
    },
    { chromium: true },
  );
}

interface Reader {
  start(opts: { container: HTMLElement }): Promise<void>;
  clearSpokenPhraseLog(): Promise<void>;
  spokenPhraseLog(): Promise<string[]>;
}
declare global {
  interface Window {
    reader: Reader;
  }
}
async function listen({ page, notes }: Lab) {
  await page.evaluate(async () => {
    const url = "/reader.js";
    window.reader = (await import(url)).virtual;
    await window.reader.start({ container: document.body });
    await window.reader.clearSpokenPhraseLog();
  });
  return async (when: string) => {
    await page.waitForTimeout(100);
    const words = await page.evaluate(async () => {
      const log = await window.reader.spokenPhraseLog();
      await window.reader.clearSpokenPhraseLog();
      return log;
    });
    notes.push(`${when} +100ms: ${JSON.stringify(words)}`);
    return words.join(" ");
  };
}
for (const part of ["dialog", "confirm", "menu"] as const) {
  test(`speech-${part}`, part, 2, `Guidepup listening → open ${part} → Escape`, async (l) => {
    const hear = await listen(l);
    await l.controls[part].focus();
    await hear("trigger");
    await l.key("Enter");
    await l.settle();
    const opened = await hear("Enter");
    await l.key("Escape");
    const closed = await hear("Escape");
    const expected = { dialog: "Editor", confirm: "Cancel", menu: "Apricot" }[part];
    check(opened.includes(expected), `Virtual reader missed ${expected}`);
    check(
      closed.includes({ dialog: "Open editor", confirm: "Remove record", menu: "Actions" }[part]),
      "Virtual reader missed returned focus",
    );
  });
}
for (const tone of ["danger", "info", "empty"] as const) {
  test(
    `speech-${tone}`,
    "status",
    2,
    tone === "empty" ? "Guidepup → Search → type zzz" : `Guidepup → show ${tone} toast`,
    async (l) => {
      const hear = await listen(l);
      if (tone === "empty") await l.controls.combo.fill("zzz");
      else await l.page.evaluate((t) => window.lab.notify(t), tone);
      await l.settle();
      const phrase = await hear(tone);
      const expected = { empty: "No match", danger: "Save failed", info: "Saved" }[tone];
      const idle = await hear("idle");
      check(`${phrase} ${idle}`.includes(expected), `No virtual announcement of ${expected}`);
      const count = `${phrase} ${idle}`.split(expected).length - 1;
      equal(count, 1, "Virtual announcement count");
      if (tone !== "empty")
        check(
          phrase.includes(tone === "danger" ? "assertive" : "polite"),
          `Guidepup announced ${phrase}`,
        );
    },
  );
}
for (const media of ["forced", "contrast", "motion"] as const) {
  test(
    `media-${media}`,
    media === "motion" ? "motion" : "visual",
    2,
    `Enable ${media} → Actions → Enter → Down`,
    async ({ open, page, role, key }) => {
      const query = {
        forced: "forced-colors: active",
        contrast: "prefers-contrast: more",
        motion: "prefers-reduced-motion: reduce",
      }[media];
      check(
        await page.evaluate((q) => matchMedia(`(${q})`).matches, query),
        `Engine could not emulate ${query}`,
      );
      await open("menu");
      if (media === "motion") {
        const durations = await page.evaluate(() =>
          document.getAnimations().map((a) => a.effect?.getTiming().duration),
        );
        check(
          !durations.some((d) => typeof d === "number" && d > 1),
          `Motion still running ${durations}`,
        );
        return;
      }
      const first = role("menuitem", "Apricot");
      // Playwright inserts an inline style for every WebKit screenshot, violating the test CSP.
      if (page.context().browser()?.browserType().name() === "webkit") {
        const paint = () =>
          first.evaluate((e) => {
            const s = getComputedStyle(e);
            return [s.backgroundColor, s.color, s.outline, s.boxShadow].join(" ");
          });
        const before = await paint();
        await key("ArrowDown");
        await page.waitForTimeout(200);
        check(before !== (await paint()), "No visible change when focus left Apricot");
        return;
      }
      const before = PNG.sync.read(await first.screenshot({ caret: "initial" }));
      await key("ArrowDown");
      const after = PNG.sync.read(await first.screenshot({ caret: "initial" }));
      check(!before.data.equals(after.data), "No visible change when focus left Apricot");
    },
    { media },
  );
}
for (const part of ["combo", "select"] as const) {
  test(`speech-${part}`, "ax", 2, `Guidepup → focus ${part} → Down → Escape`, async (l) => {
    const hear = await listen(l);
    await l.controls[part].focus();
    const name = await hear("focus");
    await l.key("ArrowDown");
    await l.visible(l.list);
    await hear("Down");
    await l.key("Escape");
    await hear("Escape");
    check(
      name.includes(part === "select" ? "Fruit" : "Search"),
      "Virtual reader missed control name",
    );
  });
}

test(
  "extended-ax-empty",
  "status",
  1,
  "Search → type zzz → inspect the No match live region",
  async ({ controls, page }) => {
    await controls.combo.fill("zzz");
    await page.getByText("No match", { exact: false }).first().waitFor();
    const { find, isLive } = await tree(page);
    const message = find("StaticText").find((n) => String(n.name?.value).includes("No match"));
    check(message, "No accessible No match text");
    check(isLive(message), "No match outside a live region");
  },
  { chromium: true },
);

for (const part of ["select", "combo"] as const) {
  test(
    `extended-ax-list-${part}`,
    "ax",
    2,
    `Open ${part} → inspect the listbox name`,
    async ({ open, page }) => {
      await open(part, part === "select" ? "Enter" : "ArrowDown");
      const { get } = await tree(page);
      const name = get("listbox").name?.value;
      check(typeof name === "string" && name.trim(), "Listbox has no accessible name");
    },
    { chromium: true },
  );
}
