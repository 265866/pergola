import { expect, test } from "bun:test";
import { NavBadge } from "../../../index";
import { show } from "../../render";

test.each([0, "0", ""])("a count of %p shows nothing", (count) => {
  const { container } = show(<NavBadge value={{ kind: "count", count, label: "none" }} />);
  expect(container.textContent).toBe("");
});

test("text counts and marks show as they are, hidden from screen readers", () => {
  const { container } = show(
    <>
      <NavBadge value={{ kind: "count", count: "100+", label: "many" }} />
      <NavBadge value={{ kind: "alert", label: "overdue" }} />
      <NavBadge value={{ kind: "dot", tone: "ok", label: "up", text: "6/7" }} />
    </>,
  );
  expect(container.textContent).toBe("100+!6/7");
  for (const badge of container.children) expect(badge.getAttribute("aria-hidden")).toBe("true");
});
