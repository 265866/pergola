import { expect, test } from "bun:test";
import { Skeleton } from "../../../index";
import { show } from "../../render";

test("takes the size it is given and is hidden from screen readers", () => {
  const { container } = show(<Skeleton width={120} height="2em" />);
  const block = container.querySelector<HTMLElement>(".pg-skeleton");
  expect(block?.style.width).toBe("120px");
  expect(block?.style.height).toBe("2em");
  expect(block?.getAttribute("aria-hidden")).toBe("true");
});

test("draws as many lines as asked", () => {
  const { container } = show(<Skeleton lines={6} />);
  expect(container.querySelectorAll(".pg-skeleton")).toHaveLength(6);
});
