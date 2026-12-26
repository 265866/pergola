import { expect, test } from "bun:test";
import { screen } from "@testing-library/react";
import { RightRail } from "../../../index";
import { show } from "../../render";

test("is a named landmark with the width it is given", () => {
  show(
    <RightRail label="Details" width={420}>
      text
    </RightRail>,
  );
  const rail = screen.getByRole("complementary", { name: "Details" });
  expect(rail.style.getPropertyValue("--pg-rail-width")).toBe("420px");
});

test("a rail that scrolls by itself starts over for a new subject", () => {
  const view = show(<RightRail label="Details" scroll="self" subject="one" />);
  const first = document.querySelector(".pg-rail-inside");
  view.rerender(<RightRail label="Details" scroll="self" subject="two" />);
  expect(document.querySelector(".pg-rail-inside")).not.toBe(first);
});
