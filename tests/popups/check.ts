import type { Locator, Page } from "playwright-core";
import type { Change } from "./fixture";

export const refs = {
  menu: "APG menu button, menu and menubar / CONTRACT Menu",
  dialog: "APG modal dialog / HTML §6.3, 6.6 / CONTRACT Dialog",
  confirm: "APG alert dialog / CONTRACT ConfirmDialog",
  select: "APG combobox and listbox / CONTRACT Select",
  combo: "APG combobox / CONTRACT Combobox",
  toast: "WCAG 4.1.3 / CONTRACT Toast",
  layer: "CONTRACT rule 13 / APG modal dialog",
  target: "CONTRACT rule 12 and Menu / WCAG 2.5.8",
  layout: "WCAG 1.4.10, 2.4.11 / CONTRACT rules 12, 14",
  motion: "CONTRACT rule 15 / WCAG 2.3.3",
  visual: "WCAG 1.4.11, 2.4.7",
  pointer: "WCAG 2.5.2 / CONTRACT Dialog, ConfirmDialog",
  ax: "WAI-ARIA 1.2 roles and states / WCAG 4.1.2",
  status: "WAI-ARIA alert, status / WCAG 4.1.3",
  hydration: "CONTRACT Dialog, Select and rules 1, 4, 5 / CSP3 style-src",
  lifecycle: "CONTRACT rules 4, 5, 11, 13 / HTML §6.3, 6.6",
  type: "APG listbox type-ahead / CONTRACT Menu",
  keyboard: "WCAG 2.1.1 / APG combobox",
};
export type Source = keyof typeof refs;
export interface Case {
  name: string;
  source: Source;
  severity: 1 | 2 | 3;
  steps: string;
  run: (lab: Lab) => Promise<void>;
  query?: string;
  touch?: boolean;
  width?: number;
  height?: number;
  scale?: number;
  chromium?: boolean;
  media?: "contrast" | "forced" | "motion";
}
export const cases: Case[] = [];
export function test(
  name: string,
  source: Source,
  severity: Case["severity"],
  steps: string,
  run: Case["run"],
  options: Partial<Omit<Case, "name" | "source" | "severity" | "steps" | "run">> = {},
) {
  cases.push({ name, source, severity, steps, run, ...options });
}
export function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error(message);
}
export function equal(value: unknown, expected: unknown, what: string) {
  check(
    JSON.stringify(value) === JSON.stringify(expected),
    `${what} expected ${JSON.stringify(expected)}, got ${JSON.stringify(value)}`,
  );
}
export async function rect(locator: Locator) {
  const box = await locator.boundingBox();
  check(box, `No visible bounds for ${locator}`);
  return box;
}
export async function active(locator: Locator) {
  return locator.evaluate((e) => {
    const focused = document.activeElement;
    const id = focused?.getAttribute("aria-activedescendant");
    return focused === e || (!!id && document.getElementById(id) === e);
  });
}
export async function within(locator: Locator) {
  return locator.evaluate((e) => e.contains(document.activeElement));
}
export async function insideView(locator: Locator) {
  const box = await rect(locator);
  const [vw, vh] = await locator.evaluate(() => [innerWidth, innerHeight] as const);
  check(
    box.x >= -1 && box.y >= -1 && box.x + box.width <= vw + 1 && box.y + box.height <= vh + 1,
    `Outside ${vw}×${vh} at ${Math.round(box.x)},${Math.round(box.y)} size ${Math.round(box.width)}×${Math.round(box.height)}`,
  );
}
export async function hit(locator: Locator) {
  check(
    await locator.evaluate((e) => {
      const r = e.getBoundingClientRect();
      return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    }),
    `Covered or clipped at center: ${locator}`,
  );
}
export function lab(page: Page, notes: string[]) {
  const role = (role: Parameters<Page["getByRole"]>[0], name?: string) =>
    page.getByRole(role, name ? { name, exact: true } : {});
  const button = (name: string) => role("button", name);
  const dialog = role("dialog", "Editor"),
    confirm = role("alertdialog"),
    menu = role("menu"),
    list = role("listbox");
  const controls = {
    menu: button("Actions"),
    select: role("combobox", "Fruit"),
    combo: role("combobox", "Search"),
    free: role("combobox", "Suggest"),
    dialog: button("Open editor"),
    confirm: button("Remove record"),
    toast: button("Notify"),
  };
  const key = async (...keys: string[]) => {
    for (const k of keys) await page.keyboard.press(k);
  };
  const settle = () =>
    page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
  const visible = async (l: Locator) => l.waitFor({ state: "visible" });
  const gone = async (l: Locator) => l.waitFor({ state: "hidden" });
  const focus = async (l: Locator) => {
    await settle();
    if (await active(l)) return;
    const current = await page.evaluate(() => {
      const e = document.activeElement;
      return [
        e?.tagName,
        e?.getAttribute("aria-label"),
        e?.getAttribute("aria-activedescendant"),
        e?.textContent?.slice(0, 45),
      ]
        .filter(Boolean)
        .join(" ");
    });
    throw new Error(`Expected focus on ${l}, got ${current}`);
  };
  const open = async (part: keyof typeof controls, k = "Enter") => {
    const target = controls[part];
    await target.focus();
    await key(k);
    await visible(
      { menu, dialog, confirm, select: list, combo: list, free: list, toast: role("alert") }[part],
    );
    await settle();
  };
  const results = () => page.evaluate(() => window.lab.results);
  async function change(action: Change) {
    await page.evaluate((a) => window.lab.change(a), action);
    await settle();
  }
  return {
    page,
    role,
    button,
    dialog,
    confirm,
    menu,
    list,
    controls,
    key,
    settle,
    visible,
    gone,
    open,
    focus,
    results,
    change,
    notes,
  };
}
export type Lab = ReturnType<typeof lab>;
