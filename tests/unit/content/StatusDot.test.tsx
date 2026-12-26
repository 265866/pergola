import { describe, expect, test } from "bun:test";
import { screen } from "@testing-library/react";
import { StatusDot } from "../../../index";
import { show } from "../../render";

describe("StatusDot", () => {
  test("is an image with a label, and hidden without one", () => {
    const view = show(<StatusDot tone="ok" label="up" />);
    expect(screen.getByRole("img", { name: "up" })).toBeTruthy();
    view.rerender(<StatusDot tone="ok" />);
    expect(screen.queryByRole("img")).toBeNull();
    expect(document.querySelector(".pg-dot")?.getAttribute("aria-hidden")).toBe("true");
  });
});
