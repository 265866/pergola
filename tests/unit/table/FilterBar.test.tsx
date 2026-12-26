import { describe, expect, mock, test } from "bun:test";
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FilterBar } from "../../../index";
import { expectFocus, show } from "../../render";

const wait = (ms: number) => act(() => new Promise((done) => setTimeout(done, ms)));

describe("FilterBar", () => {
  test("is a named search region around what it is given", () => {
    show(
      <FilterBar
        label="Filter items"
        search={<input aria-label="Search" />}
        action={<a href="/new">New</a>}
      >
        <select aria-label="Kind" />
      </FilterBar>,
    );
    const bar = document.querySelector("search");
    expect(bar?.getAttribute("aria-label")).toBe("Filter items");
    for (const name of ["Search", "Kind"]) {
      expect(bar?.contains(screen.getByLabelText(name))).toBe(true);
    }
    expect(bar?.contains(screen.getByRole("link", { name: "New" }))).toBe(true);
  });

  test("shows a new result at once, and announces it once it settles", async () => {
    const view = show(<FilterBar label="Filter items" result="6 of 6" />);
    expect(screen.getByRole("status").textContent).toBe("6 of 6");
    view.rerender(<FilterBar label="Filter items" result="3 of 6" />);
    view.rerender(<FilterBar label="Filter items" result="1 of 6" />);
    expect(screen.getByText("1 of 6")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe("6 of 6");
    await wait(800);
    expect(screen.getByRole("status").textContent).toBe("1 of 6");
  });

  test("Clear shows only while a filter is on, and focus stays in the bar", async () => {
    const onClear = mock();
    const view = show(<FilterBar label="Filter items" active={2} onClear={onClear} />);
    await userEvent.click(screen.getByRole("button", { name: /Clear filters\s*2/ }));
    expect(onClear).toHaveBeenCalledTimes(1);
    view.rerender(<FilterBar label="Filter items" active={0} onClear={onClear} />);
    expect(screen.queryByRole("button")).toBeNull();
    expectFocus(document.querySelector("search"));
  });

  test("hides what the provider hides", () => {
    show(<FilterBar label="For a@b.c" result="a@b.c has 2" />, {
      formatText: (text) => text.replaceAll("a@b.c", "hidden"),
    });
    expect(document.body.innerHTML).not.toContain("a@b.c");
  });

  test("an empty result keeps the region for the next one, and takes no room", () => {
    const { rerender } = show(<FilterBar label="Filter items" result="" />);
    const region = screen.getByRole("status");
    const row = () => region.closest<HTMLElement>(".pg-filters-result");
    expect(row()?.dataset.empty).toBe("true");
    rerender(<FilterBar label="Filter items" result="" active={1} onClear={() => {}} />);
    expect(row()?.dataset.empty).toBeUndefined();
    rerender(<FilterBar label="Filter items" result="3 of 6" />);
    expect(row()?.dataset.empty).toBeUndefined();
    expect(screen.getByRole("status")).toBe(region);
  });
});
