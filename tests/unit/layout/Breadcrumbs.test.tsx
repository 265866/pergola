import { expect, test } from "bun:test";
import { screen, within } from "@testing-library/react";
import { Breadcrumbs, Page } from "../../../index";
import { show } from "../../render";

test("links to the pages above, and marks the page itself", () => {
  show(
    <Breadcrumbs
      items={[
        { label: "Items", href: "/" },
        { label: "Copies", href: "/copies" },
      ]}
    />,
  );
  const nav = within(screen.getByRole("navigation", { name: "Breadcrumbs" }));
  expect(nav.getAllByRole("link").map((link) => link.textContent)).toEqual(["Items"]);
  const here = nav.getByText("Copies");
  expect(here.getAttribute("aria-current")).toBe("page");
  // It may be cut, so the whole of it is in the tooltip.
  expect(here.getAttribute("title")).toBe("Copies");
});

test("a level without a page of its own is only text", () => {
  show(<Breadcrumbs items={[{ label: "Items" }, { label: "Copies" }]} />);
  expect(screen.queryByRole("link")).toBeNull();
  expect(screen.getByText("Items").hasAttribute("aria-current")).toBe(false);
});

test("two folders of a path may have the same name", () => {
  show(
    <Breadcrumbs
      look="path"
      items={[{ label: "lib", href: "#1" }, { label: "lib", href: "#2" }, { label: "a.ts" }]}
    />,
  );
  expect(
    screen.getAllByRole("link", { name: "lib" }).map((link) => link.getAttribute("href")),
  ).toEqual(["#1", "#2"]);
});

test("a page adds its own name at the end", () => {
  show(<Page title="example/tools" crumbs={[{ label: "Items", href: "/" }]} />);
  const nav = within(screen.getByRole("navigation", { name: "Breadcrumbs" }));
  expect(nav.getAllByRole("listitem")).toHaveLength(2);
  expect(nav.getByText("example/tools").getAttribute("aria-current")).toBe("page");
});

test("only a path that offers copying has a copy button", () => {
  const items = [{ label: "docs" }];
  const view = show(<Breadcrumbs items={items} look="path" copy="docs" />);
  expect(screen.getByRole("button", { name: "Copy path" })).toBeTruthy();
  view.rerender(<Page title="Guide" crumbs={items} />);
  const nav = screen.getByRole("navigation", { name: "Breadcrumbs" });
  expect(within(nav).queryByRole("button")).toBeNull();
});
