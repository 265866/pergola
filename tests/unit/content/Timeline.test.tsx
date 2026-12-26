import { describe, expect, test } from "bun:test";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NeedsYouList, Timeline, type TimelineItem } from "../../../index";
import { expectFocus, NOW, show } from "../../render";

const HOUR = 3_600_000;
const item = (id: string, more: Partial<TimelineItem> = {}): TimelineItem => ({
  id,
  at: NOW,
  title: `event ${id}`,
  ...more,
});

describe("Timeline", () => {
  test("is a named list in the order it is given", () => {
    show(<Timeline label="Activity" items={[item("b"), item("a", { detail: "why" })]} />);
    const list = screen.getByRole("list", { name: "Activity" });
    const rows = within(list).getAllByRole("listitem");
    expect(rows.map((row) => row.textContent?.includes("event b"))).toEqual([true, false]);
    expect(screen.getByText("why")).toBeTruthy();
  });

  test("a link is named by its title, and what opens stays closed until asked", async () => {
    show(
      <Timeline
        label="Activity"
        items={[
          item("a", { href: "/a", end: "2 MB", selected: true }),
          item("b", { more: "inside" }),
        ]}
      />,
    );
    const link = screen.getByRole("link", { name: "event a", current: true });
    expect(link.getAttribute("href")).toBe("/a");
    expect(screen.queryByText("inside")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "event b", expanded: false }));
    expect(screen.getByText("inside")).toBeTruthy();
  });

  test("a new item moves no focus and announces nothing", () => {
    const old = item("a", { href: "/a" });
    const view = show(<Timeline label="Activity" items={[old]} />);
    const link = screen.getByRole("link", { name: "event a" });
    link.focus();
    view.rerender(<Timeline label="Activity" items={[item("b"), old]} />);
    expectFocus(link);
    expect(document.querySelector("[aria-live], [role=status], [role=log]")).toBeNull();
  });

  test("days have a heading and a count", () => {
    show(
      <Timeline
        label="Activity"
        days
        items={[item("c"), item("b", { at: NOW - HOUR }), item("a", { at: NOW - 48 * HOUR })]}
      />,
      { timeZone: "UTC", locale: "en-US" },
    );
    const days = screen.getAllByRole("heading", { level: 3 });
    expect(days.map((day) => day.textContent)).toEqual(["Jan 12 2", "Jan 10 1"]);
    expect(screen.getAllByText(/^event/)).toHaveLength(3);
    expect(document.querySelector("time")?.getAttribute("datetime")).toBe(
      new Date(NOW).toISOString(),
    );
  });

  test("goes on counting beyond a week when asked to", () => {
    const at = NOW - 14 * 24 * HOUR;
    const words = (time: string) => document.querySelector(time)?.textContent;
    const settings = { timeZone: "UTC", locale: "en-US" };
    show(<Timeline label="Activity" items={[item("a", { at })]} dateAfter={false} />, settings);
    expect(words(".pg-timeline-time")).toBe("14 d ago");
    show(<NeedsYouList items={[{ id: "a", title: "a", since: at }]} dateAfter={false} />, settings);
    expect(words(".pg-needs-since")).toBe("14 d ago");
  });

  test("writes the date beside the age when asked to", () => {
    const items = [item("a", { at: NOW - 30 * HOUR })];
    const { rerender } = show(<Timeline label="Activity" items={items} time="both" />, {
      timeZone: "UTC",
      locale: "en-US",
    });
    const words = () => document.querySelector(".pg-timeline-time")?.textContent;
    expect(words()).toBe("1 d ago, 7:46 AM");
    rerender(<Timeline label="Activity" items={items} time="both" exact="short" />);
    expect(words()).toBe("1 d ago, Jan 11, 7:46 AM");
  });
});
