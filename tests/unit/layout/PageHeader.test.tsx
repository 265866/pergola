import { describe, expect, mock, test } from "bun:test";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { AppShell, Page, type PageAction, PageHeader } from "../../../index";
import { placeActions } from "../../../src/layout/PageHeader";
import { expectFocus, show } from "../../render";

const ids = (set: ReadonlySet<PageAction>) => [...set].map((action) => action.id).sort();
const act = (id: string, more: Partial<PageAction> = {}): PageAction => ({
  id,
  label: id,
  ...more,
});

describe("where actions go", () => {
  test("up to three are buttons on a desktop, the destructive one included", () => {
    const { desktop, phone } = placeActions([
      act("a", { primary: true }),
      act("b"),
      act("c", { danger: true }),
    ]);
    expect(ids(desktop)).toEqual(["a", "b", "c"]);
    expect(ids(phone)).toEqual(["a"]);
  });

  test("of more than three, the main and the kept ones come first, and no destructive one", () => {
    const { desktop, phone } = placeActions([
      act("a"),
      act("b"),
      act("danger", { danger: true, keep: true }),
      act("keep", { keep: true }),
      act("main", { primary: true }),
    ]);
    expect(ids(desktop)).toEqual(["a", "keep", "main"]);
    expect(ids(phone)).toEqual(["keep", "main"]);
  });

  test("a phone keeps two beside the main one at most", () => {
    const { phone } = placeActions([
      act("main", { primary: true }),
      act("a", { keep: true }),
      act("b", { keep: true }),
      act("c", { keep: true }),
    ]);
    expect(ids(phone)).toEqual(["a", "b", "main"]);
  });

  test("a single action never hides in a menu", () => {
    const { desktop, phone } = placeActions([act("only")]);
    expect(ids(desktop)).toEqual(["only"]);
    expect(ids(phone)).toEqual(["only"]);
  });
});

test("the title is the one main heading, and its count stays out of the name", () => {
  show(<PageHeader title="Watchlist" count={6} meta="Newest first" />);
  expect(screen.getAllByRole("heading")).toHaveLength(1);
  expect(screen.getByRole("heading", { level: 1, name: "Watchlist" })).toBeTruthy();
  expect(screen.getByText("6")).toBeTruthy();
  expect(screen.getByText("Newest first")).toBeTruthy();
});

test("can be a second heading, under a headline", () => {
  show(<PageHeader title="Watchlist" headingLevel={2} />);
  expect(screen.getByRole("heading", { level: 2 })).toBeTruthy();
});

test("actions run, go somewhere, or say why they cannot", async () => {
  const onSelect = mock();
  const blocked = mock();
  show(
    <PageHeader
      title="example/tools"
      actions={[
        act("Check now", { onSelect, primary: true }),
        act("Export", { href: "/export", download: "items.csv" }),
        act("Delete", { onSelect: blocked, danger: true, disabledReason: "Still copying." }),
      ]}
    />,
  );
  await userEvent.click(screen.getByRole("button", { name: "Check now" }));
  expect(onSelect).toHaveBeenCalledTimes(1);
  expect(onSelect.mock.calls[0]).toEqual([]);

  const link = screen.getByRole("link", { name: "Export" });
  expect(link.getAttribute("href")).toBe("/export");
  expect(link.getAttribute("download")).toBe("items.csv");

  const stopped = screen.getByRole("button", { name: "Delete" });
  await userEvent.click(stopped);
  expect(blocked).not.toHaveBeenCalled();
  expect(stopped.getAttribute("aria-disabled")).toBe("true");
  expect(screen.getByText("Still copying.")).toBeTruthy();
});

test("a busy action ignores clicks and keeps focus", async () => {
  const onSelect = mock();
  show(<PageHeader title="Items" actions={[act("Check", { onSelect, busy: true })]} />);
  const button = screen.getByRole("button", { name: "Check" });
  await userEvent.click(button);
  expect(onSelect).not.toHaveBeenCalled();
  expectFocus(button);
});

describe("in a page", () => {
  test("focus can move to the title", () => {
    const title = createRef<HTMLHeadingElement>();
    show(<Page title="Order" heading={<em>Order 7</em>} titleRef={title} />);
    title.current?.focus();
    expectFocus(screen.getByRole("heading", { level: 1, name: "Order 7" }));
    expect(document.title).toBe("Order");
  });

  test("with a headline there is still only one main heading", () => {
    show(
      <AppShell brand="Lookout" currentPath="/">
        <Page title="Overview" headline={<h1>All up</h1>} />
      </AppShell>,
    );
    expect(screen.getAllByRole("heading", { level: 1 }).map((h1) => h1.textContent)).toEqual([
      "All up",
    ]);
  });
});

test("hides what the provider hides", () => {
  show(
    <PageHeader title="a@b.c" meta="a@b.c" actions={[act("x", { label: "Write to a@b.c" })]} />,
    { formatText: (text) => text.replaceAll("a@b.c", "hidden") },
  );
  expect(document.body.innerHTML).not.toContain("a@b.c");
});
