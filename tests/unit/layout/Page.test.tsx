import { describe, expect, mock, test } from "bun:test";
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppShell, Page, RightRail } from "../../../index";
import { expectFocus, NOW, show } from "../../render";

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

test("a notice is between the title and the tabs", () => {
  show(
    <Page title="Item" notice={<p>archived</p>} tabs={<p>tabs</p>}>
      content
    </Page>,
  );
  const words = document.querySelector(".pg-page-body")?.textContent;
  expect(words).toBe("Itemarchivedtabscontent");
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

  test("a failure ends with newer data, however that came", async () => {
    let at = NOW - 60_000;
    const fails = async () => {
      throw new Error("no answer");
    };
    const page = (more = {}) => (
      <Page
        title="Overview"
        headline={headline}
        updatedAt={new Date(at)}
        onRefresh={fails}
        {...more}
      />
    );
    const { rerender } = show(page());
    await userEvent.click(screen.getByRole("button", { name: "Refresh" }));
    rerender(page());
    expect(screen.getByRole("status").textContent).toBe("Could not refresh");
    at = NOW;
    rerender(page());
    expect(screen.getByRole("status").textContent).toBe("");
    expect(document.querySelector('.pg-updated[data-state="failed"]')).toBeNull();
  });

  test("a failure that comes after newer data still counts", async () => {
    let fail: (error: Error) => void = () => {};
    const onRefresh = () =>
      new Promise<void>((_, reject) => {
        fail = reject;
      });
    const page = (at: number) => (
      <Page title="Overview" headline={headline} updatedAt={at} onRefresh={onRefresh} />
    );
    const { rerender } = show(page(NOW - 60_000));
    await userEvent.click(screen.getByRole("button", { name: "Refresh" }));
    rerender(page(NOW));
    await act(async () => fail(new Error("no answer")));
    expect(screen.getByRole("status").textContent).toBe("Could not refresh");
  });

  test("says that the first read is running, and not that nothing has loaded", () => {
    const words = () => document.querySelector(".pg-strip-time")?.textContent;
    const page = (more: object) => (
      <Page title="Overview" headline={headline} updatedAt={null} {...more} />
    );
    const { rerender } = show(page({ refreshing: true }));
    expect(words()).toBe("Loading");
    rerender(page({}));
    expect(words()).toBe("Not loaded");
    rerender(page({ refreshing: true, refreshError: "offline" }));
    expect(words()).toContain("Not loaded");
  });
});
