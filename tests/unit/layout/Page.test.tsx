import { describe, expect, mock, test } from "bun:test";
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppShell, Page, RightRail } from "../../../index";
import { expectFocus, show } from "../../render";

const headline = <h1>Everything is up</h1>;

test("names the window after the page and the app", () => {
  show(
    <AppShell brand="Lookout" currentPath="/">
      <Page title="Overview" headline={headline} />
    </AppShell>,
  );
  expect(document.title).toBe("Overview · Lookout");
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
});

test("the rail comes between the headline and the content, once", () => {
  show(
    <Page title="Overview" headline={headline} rail={<RightRail label="Needs you">rail</RightRail>}>
      content
    </Page>,
  );
  const text = document.querySelector(".pg-page-body")?.textContent;
  expect(text).toBe("Everything is uprailcontent");
  expect(screen.getByRole("complementary", { name: "Needs you" })).toBeTruthy();
});

describe("Refresh", () => {
  test("is busy until the promise settles, and keeps focus", async () => {
    let finish = () => {};
    const onRefresh = mock(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    show(<Page title="Overview" headline={headline} onRefresh={onRefresh} />);
    const button = screen.getByRole("button", { name: "Refresh" });
    await userEvent.click(button);
    await userEvent.click(button);
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(button.getAttribute("aria-busy")).toBe("true");
    expectFocus(button);
    await act(async () => finish());
    expect(button.hasAttribute("aria-busy")).toBe(false);
  });

  test("announces a failure", async () => {
    show(
      <Page
        title="Overview"
        headline={headline}
        onRefresh={async () => {
          throw new Error("no answer");
        }}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Refresh" }));
    expect(screen.getByRole("status").textContent).toBe("Could not refresh");
  });
});
