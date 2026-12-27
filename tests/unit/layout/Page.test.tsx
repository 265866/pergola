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
  /** A read that ends when the test says so. */
  const held = () => {
    const ends: ((worked: boolean) => void)[] = [];
    const onRefresh = mock(
      () =>
        new Promise<void>((resolve, reject) => {
          ends.push((worked) => (worked ? resolve() : reject(new Error("no answer"))));
        }),
    );
    return {
      onRefresh,
      end: (read: number, worked = true) => act(async () => ends[read]?.(worked)),
    };
  };

  test("is busy until the promise settles, and keeps focus", async () => {
    const { onRefresh, end } = held();
    show(<Page title="Overview" headline={headline} onRefresh={onRefresh} />);
    const button = screen.getByRole("button", { name: "Refresh" });
    await userEvent.click(button);
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect(button.querySelector("[data-spin]")).toBeTruthy();
    expectFocus(button);
    await end(0);
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(button.hasAttribute("aria-busy")).toBe(false);
  });

  test("a press while it reads makes it read once more, however many there were", async () => {
    const { onRefresh, end } = held();
    show(<Page title="Overview" headline={headline} onRefresh={onRefresh} />);
    const button = screen.getByRole("button", { name: "Refresh" });
    await userEvent.click(button);
    await userEvent.click(button);
    await userEvent.click(button);
    expect(onRefresh).toHaveBeenCalledTimes(1);
    // What was asked for later may not be in the answer that is on its way.
    await end(0, false);
    expect(onRefresh).toHaveBeenCalledTimes(2);
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect(screen.getByRole("status").textContent).toBe("");
    await end(1);
    expect(onRefresh).toHaveBeenCalledTimes(2);
    expect(button.hasAttribute("aria-busy")).toBe(false);
    expectFocus(button);
  });

  test("a press during a read that the app started itself waits for its end", async () => {
    const { onRefresh, end } = held();
    const page = (refreshing: boolean) => (
      <Page title="Overview" headline={headline} refreshing={refreshing} onRefresh={onRefresh} />
    );
    const { rerender, unmount } = show(page(true));
    await userEvent.click(screen.getByRole("button", { name: "Refreshing" }));
    expect(onRefresh).not.toHaveBeenCalled();
    rerender(page(false));
    expect(onRefresh).toHaveBeenCalledTimes(1);
    // One that is still asked for when the page goes is not.
    await userEvent.click(screen.getByRole("button", { name: "Refreshing" }));
    unmount();
    await end(0);
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  test("a press that waits stays with what it was made for", async () => {
    const reads: string[] = [];
    const page = (item: string, refreshing: boolean) => (
      <Page title="Item" refreshing={refreshing} onRefresh={() => reads.push(item)} />
    );
    const { rerender } = show(page("a", true));
    await userEvent.click(screen.getByRole("button", { name: "Refreshing" }));
    // The app shows another item, whose own first read is under way.
    rerender(page("b", true));
    rerender(page("b", false));
    expect(reads).toEqual(["a"]);
    await userEvent.click(await screen.findByRole("button", { name: "Refresh" }));
    expect(reads).toEqual(["a", "b"]);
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
