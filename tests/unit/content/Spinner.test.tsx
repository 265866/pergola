import { expect, test } from "bun:test";
import { screen } from "@testing-library/react";
import { Spinner } from "../../../index";
import { show } from "../../render";

test("is decoration without a label", () => {
  show(<Spinner />);
  expect(screen.queryByRole("status")).toBeNull();
  expect(document.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
});

test("announces its label", () => {
  show(<Spinner label="Reading the file" />);
  expect(screen.getByRole("status").textContent).toBe("Reading the file");
});
