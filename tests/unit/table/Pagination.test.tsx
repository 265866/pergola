import { describe, expect, mock, test } from "bun:test";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LoadMore, Pagination } from "../../../index";
import { expectFocus, show } from "../../render";

describe("Pagination", () => {
  test("is a named navigation with links, a range and a blocked side", () => {
    show(
      <Pagination
        label="Alert pages"
        newer={null}
        older={{ href: "?before=50" }}
        range="1 to 50"
      />,
    );
    expect(screen.getByRole("navigation", { name: "Alert pages" }).textContent).toContain(
      "1 to 50",
    );
    expect(screen.getByRole("link", { name: "Older" }).getAttribute("href")).toBe("?before=50");
    expect(screen.getByRole("button", { name: "Newer" }).getAttribute("aria-disabled")).toBe(
      "true",
    );
  });

  test("calls the app, and keeps focus when that side runs out", async () => {
    const onSelect = mock();
    const view = show(<Pagination label="Pages" newer={null} older={{ onSelect }} />);
    const older = screen.getByRole("button", { name: "Older" });
    await userEvent.click(older);
    expect(onSelect).toHaveBeenCalledTimes(1);
    view.rerender(<Pagination label="Pages" newer={{ onSelect }} older={null} />);
    expectFocus(older);
    await userEvent.click(older);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  test("goes nowhere while busy", async () => {
    const onSelect = mock();
    show(<Pagination label="Pages" newer={{ href: "/a" }} older={{ onSelect }} busy />);
    expect(screen.queryByRole("link")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Older" }));
    expect(onSelect).not.toHaveBeenCalled();
  });
});

describe("LoadMore", () => {
  test("loads, waits, and offers Retry on the same button after a failure", async () => {
    const onMore = mock();
    const view = show(<LoadMore onMore={onMore} label="Show 50 more" note="50 of 120" />);
    const button = screen.getByRole("button", { name: "Show 50 more" });
    await userEvent.click(button);
    expect(onMore).toHaveBeenCalledTimes(1);
    view.rerender(<LoadMore onMore={onMore} busy />);
    await userEvent.click(button);
    expect(onMore).toHaveBeenCalledTimes(1);
    view.rerender(<LoadMore onMore={onMore} error="no answer" />);
    expect(screen.getByRole("alert").textContent).toBe("Could not load: no answer");
    expectFocus(screen.getByRole("button", { name: "Retry" }));
    await userEvent.keyboard("{Enter}");
    expect(onMore).toHaveBeenCalledTimes(2);
  });

  test("at the end, focus goes from the button to the text", async () => {
    const view = show(<LoadMore onMore={() => {}} end="Start of history" />);
    screen.getByRole("button").focus();
    view.rerender(<LoadMore onMore={null} end="Start of history" />);
    expect(screen.queryByRole("button")).toBeNull();
    expectFocus(screen.getByText("Start of history"));
  });

  test("at the end, focus that is elsewhere stays there", () => {
    const page = (onMore: (() => void) | null) => (
      <>
        <input aria-label="Search" />
        <LoadMore onMore={onMore} end="Start of history" />
      </>
    );
    const view = show(page(() => {}));
    screen.getByRole("button").focus();
    screen.getByLabelText("Search").focus();
    view.rerender(page(null));
    expectFocus(screen.getByLabelText("Search"));
  });
});
