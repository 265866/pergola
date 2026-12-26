import { expect, test } from "bun:test";
import { act, screen } from "@testing-library/react";
import { Page, RouteFocus } from "../../../index";
import { MAIN_ID } from "../../../src/layout/SkipLink";
import { expectFocus, show } from "../../render";

/** Layout decides whether a heading can be seen, so the rest is in tests/browser/layout.browser.ts. */
const app = (path: string, title: string) => (
  <main id={MAIN_ID} tabIndex={-1}>
    <button type="button">Next</button>
    <Page title={title} key={path} />
    <RouteFocus path={path} scroll={false} />
  </main>
);
const said = () => document.querySelector("main > [role=status]")?.textContent;
const wait = (ms: number) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));

test("says nothing and moves nothing on first load", async () => {
  show(app("/", "Items"));
  await wait(120);
  expect(said()).toBe("");
  expectFocus(document.body);
});

test("a change of anything but the path does nothing", async () => {
  const view = show(app("/", "Items"));
  screen.getByRole("button", { name: "Next" }).focus();
  view.rerender(app("/", "2 items"));
  await wait(120);
  expect(said()).toBe("");
  expectFocus(screen.getByRole("button", { name: "Next" }));
});

test("announces the new title after a change", async () => {
  const view = show(app("/", "Items"));
  view.rerender(app("/alerts", "Alerts"));
  await wait(1100);
  expect(said()).toBe("Alerts");
});
