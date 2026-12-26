import { expect, mock, test } from "bun:test";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IconButton, IconRefresh } from "../../../index";
import { expectFocus, show } from "../../render";

test("is named by its label", () => {
  show(<IconButton label="Refresh" icon={<IconRefresh />} />);
  const button = screen.getByRole("button", { name: "Refresh" });
  expect(button.getAttribute("title")).toBe("Refresh");
});

test("busy blocks it, and spins its own icon when asked", async () => {
  const onClick = mock();
  show(<IconButton label="Refresh" icon={<IconRefresh />} busy spin onClick={onClick} />);
  const button = screen.getByRole("button");
  await userEvent.click(button);
  expect(onClick).not.toHaveBeenCalled();
  expect(button.getAttribute("aria-busy")).toBe("true");
  expect(button.querySelector("[data-spin] .pg-icon")).toBeTruthy();
  expect(button.querySelector(".pg-spinner")).toBeNull();
});

test("busy shows one spinner in place of the icon", () => {
  show(<IconButton label="Refresh" icon={<IconRefresh />} busy />);
  expect(document.querySelectorAll(".pg-spinner")).toHaveLength(1);
  expect(document.querySelector(".pg-icon")).toBeNull();
});

test("with an address it is a link, and a button again when disabled", () => {
  const view = show(<IconButton label="Open" icon={<IconRefresh />} href="/a" />);
  expect(screen.getByRole("link", { name: "Open" }).getAttribute("href")).toBe("/a");
  view.rerender(<IconButton label="Open" icon={<IconRefresh />} href="/a" disabled />);
  expect(screen.queryByRole("link")).toBeNull();
  expect(screen.getByRole("button", { name: "Open" })).toBeTruthy();
});

test("a link that is busy cannot be followed, and keeps the focus", async () => {
  const icon = <IconRefresh />;
  const before = location.hash;
  const view = show(<IconButton label="Open" icon={icon} href="#b" />);
  screen.getByRole("link").focus();
  view.rerender(<IconButton label="Open" icon={icon} href="#b" busy />);
  expect(screen.queryByRole("link")).toBeNull();
  const button = screen.getByRole("button", { name: "Open" });
  expect(button.getAttribute("aria-disabled")).toBe("true");
  expect(button.getAttribute("aria-busy")).toBe("true");
  expectFocus(button);
  await userEvent.click(button);
  expect(location.hash).toBe(before);
});

test.each([undefined, "/a"])(
  "keeps a tooltip and other attributes of the app's own, at %p",
  async (href) => {
    const onClick = mock((event: { preventDefault: () => void }) => event.preventDefault());
    show(
      <IconButton
        label="Close"
        title="Close (Esc)"
        icon={<IconRefresh />}
        href={href}
        id="close"
        aria-describedby="more"
        data-kind="quiet"
        onClick={onClick}
      />,
    );
    const button = screen.getByRole(href ? "link" : "button", { name: "Close" });
    const read = ["title", "id", "aria-describedby", "data-kind"].map((name) =>
      button.getAttribute(name),
    );
    expect(read).toEqual(["Close (Esc)", "close", "more", "quiet"]);
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  },
);
