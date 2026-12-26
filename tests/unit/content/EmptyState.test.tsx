import { describe, expect, test } from "bun:test";
import { screen } from "@testing-library/react";
import { EmptyState } from "../../../index";
import { show } from "../../render";

describe("EmptyState", () => {
  test("says no match politely, and nothing yet silently", () => {
    const view = show(<EmptyState kind="no-match" title="Nothing matches" />);
    expect(screen.getByRole("status").textContent).toBe("Nothing matches");
    view.rerender(<EmptyState title="No alerts yet">They show up here.</EmptyState>);
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByRole("heading")).toBeNull();
  });

  test("a page has a main heading", () => {
    show(<EmptyState look="page" title="Page not found" />);
    expect(screen.getByRole("heading", { level: 1, name: "Page not found" })).toBeTruthy();
  });
});
