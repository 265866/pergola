import { expect, test } from "bun:test";
import { screen } from "@testing-library/react";
import { AppShell } from "../../../index";
import { show } from "../../render";

test("a sidebar can hold only the app's content", () => {
  show(<AppShell brand="Lookout" currentPath="/" sidebarBody={<ul aria-label="People" />} />);
  expect(screen.getByRole("list", { name: "People" })).toBeTruthy();
  expect(screen.queryByRole("navigation")).toBeNull();
});

test("a slot learns whether the sidebar is only icons", () => {
  const slot = ({ collapsed }: { collapsed: boolean }) => (collapsed ? "icons" : "words");
  show(<AppShell brand="Lookout" currentPath="/" sidebarFooter={slot} defaultCollapsed />);
  expect(screen.getByText("icons")).toBeTruthy();
});
