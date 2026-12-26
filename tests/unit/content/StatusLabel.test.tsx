import { describe, expect, spyOn, test } from "bun:test";
import { screen } from "@testing-library/react";
import { StatusLabel } from "../../../index";
import { show } from "../../render";

describe("StatusLabel", () => {
  const look = () => document.querySelector(".pg-status")?.getAttribute("data-look");

  test("is quiet for what is fine and a pill for the rest", () => {
    const view = show(<StatusLabel tone="ok">Up</StatusLabel>);
    expect(look()).toBe("dot");
    view.rerender(<StatusLabel tone="danger">Down</StatusLabel>);
    expect(look()).toBe("pill");
    view.rerender(
      <StatusLabel tone="danger" look="dot">
        Down
      </StatusLabel>,
    );
    expect(look()).toBe("dot");
  });

  test("writes the words as given, and has no live region", () => {
    show(<StatusLabel tone="info">transferFrom(address)</StatusLabel>);
    expect(document.querySelector(".pg-status")?.textContent).toBe("transferFrom(address)");
    expect(screen.queryByRole("status")).toBeNull();
  });

  test("text that may be cut is whole in the tooltip", () => {
    show(
      <StatusLabel tone="info" overflow="cut">
        A long one
      </StatusLabel>,
    );
    expect(screen.getByTitle("A long one")).toBeTruthy();
  });
});

test("may gain and lose its icon without a word from React", () => {
  const errors = spyOn(console, "error").mockImplementation(() => {});
  try {
    const { rerender } = show(
      <StatusLabel tone="ok" icon="x">
        Up
      </StatusLabel>,
    );
    rerender(<StatusLabel tone="ok">Up</StatusLabel>);
    rerender(
      <StatusLabel tone="ok" icon="x">
        Up
      </StatusLabel>,
    );
    expect(errors).not.toHaveBeenCalled();
  } finally {
    errors.mockRestore();
  }
});
