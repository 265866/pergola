import { expect, test } from "bun:test";
import { screen } from "@testing-library/react";
import { LinkButton, type LinkProps } from "../../../index";
import { show } from "../../render";

const AppLink = ({ scroll, ...rest }: LinkProps) => <a data-app={scroll ?? "top"} {...rest} />;

test("goes through the app's link", () => {
  show(
    <LinkButton href="/items" scroll="keep">
      Items
    </LinkButton>,
    { link: AppLink },
  );
  expect(screen.getByRole("link", { name: "Items" }).dataset.app).toBe("keep");
});

test("a new tab says so and does not pass the address", () => {
  show(
    <LinkButton href="https://example.com/" external>
      Site
    </LinkButton>,
    { link: AppLink },
  );
  const link = screen.getByRole("link");
  expect(link.dataset.app).toBeUndefined();
  expect(link.getAttribute("target")).toBe("_blank");
  expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  expect(link.textContent).toContain("opens in a new tab");
});

test("a download is a plain anchor", () => {
  show(
    <LinkButton href="/a.zip" download="a.zip">
      Download
    </LinkButton>,
    { link: AppLink },
  );
  expect(screen.getByRole("link").dataset.app).toBeUndefined();
  expect(screen.getByRole("link").getAttribute("download")).toBe("a.zip");
});

test("a reason turns it into a blocked button with the reason in words", () => {
  show(
    <LinkButton href="/older" disabledReason="This is the oldest page.">
      Older
    </LinkButton>,
  );
  expect(screen.queryByRole("link")).toBeNull();
  expect(screen.getByRole("button").getAttribute("aria-disabled")).toBe("true");
  expect(screen.getByText("This is the oldest page.")).toBeTruthy();
});
