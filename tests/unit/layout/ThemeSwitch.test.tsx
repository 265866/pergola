import { expect, test } from "bun:test";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeSwitch } from "../../../index";
import { show } from "../../render";

test("the button steps through the choices", async () => {
  show(<ThemeSwitch />, { theme: { defaultChoice: "dark" } });
  await userEvent.click(screen.getByRole("button", { name: "Theme: Dark" }));
  expect(document.documentElement.getAttribute("data-theme")).toBe("light");
  await userEvent.click(screen.getByRole("button", { name: "Theme: Light" }));
  await userEvent.click(screen.getByRole("button", { name: "Theme: System" }));
  expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
});

test("the other looks are a radio group", async () => {
  show(<ThemeSwitch look="icons" choices={["dark", "light"]} />);
  expect(screen.getByRole("group", { name: "Theme" })).toBeTruthy();
  expect(screen.getAllByRole("radio")).toHaveLength(2);
  await userEvent.click(screen.getByRole("radio", { name: "Light" }));
  expect(document.documentElement.getAttribute("data-theme")).toBe("light");
});
