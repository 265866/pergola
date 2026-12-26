import { afterEach, beforeEach, expect, jest, spyOn, test } from "bun:test";
import { act, render, screen } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { PergolaProvider, RelativeTime } from "../../../index";
import { NOW, show } from "../../render";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const ZONE = { locale: "en-US", timeZone: "America/Los_Angeles" };

beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
});

const time = () => document.querySelector("time");

test("a time element with the machine's form and the full date in the tooltip", () => {
  show(<RelativeTime at={NOW - 5 * MINUTE} prefix="Checked" titlePrefix="Last checked" />, ZONE);
  expect(time()?.textContent).toBe("Checked 5 min ago");
  expect(time()?.getAttribute("datetime")).toBe("1970-01-12T13:41:40.000Z");
  expect(time()?.title).toBe("Last checked Monday, January 12, 1970 at 5:41:40 AM PST");
});

test("the future, bare, and now", () => {
  show(
    <>
      <RelativeTime at={NOW + 40 * MINUTE} />
      <RelativeTime at={NOW - 5 * MINUTE} style="bare" />
      <RelativeTime at={NOW + 1500} />
    </>,
  );
  expect([...document.querySelectorAll("time")].map((one) => one.textContent)).toEqual([
    "in 40 min",
    "5 min",
    "just now",
  ]);
});

test("null shows the fallback alone, and an unreadable moment claims nothing", () => {
  const { container } = show(
    <>
      <RelativeTime at={null} prefix="Checked" />
      <RelativeTime at={undefined} fallback="Not checked yet" />
      <RelativeTime at="soon" />
    </>,
    { labels: { never: "Never" } },
  );
  expect([...container.children].map((one) => one.textContent)).toEqual([
    "Never",
    "Not checked yet",
    "–",
  ]);
  expect(time()).toBeNull();
});

test("after a week it is a date, either way, unless told otherwise", () => {
  show(
    <>
      <RelativeTime at={NOW - 7 * DAY} />
      <RelativeTime at={NOW - 7 * DAY - 1} />
      <RelativeTime at={NOW + 8 * DAY} prefix="Ends" />
      <RelativeTime at={NOW - 40 * DAY} />
      <RelativeTime at={NOW - 40 * DAY} dateAfter={false} />
      <RelativeTime at={NOW - 2 * DAY} dateAfter={DAY} />
    </>,
    ZONE,
  );
  expect([...document.querySelectorAll("time")].map((one) => one.textContent)).toEqual([
    "7 d ago",
    "Jan 5",
    "Ends Jan 20",
    "Dec 3, 1969",
    "40 d ago",
    "Jan 10",
  ]);
});

test("the exact time stands beside an age, and never repeats a date", () => {
  show(
    <>
      <RelativeTime at={NOW - 180 * MINUTE} exact="short" />
      <RelativeTime at={NOW - 8 * DAY} exact="short" />
      <RelativeTime at={NOW - 8 * DAY} exact="time" />
    </>,
    ZONE,
  );
  expect([...document.querySelectorAll("time")].map((one) => one.textContent)).toEqual([
    "3 h ago, Jan 12, 2:46 AM",
    "Jan 4, 5:46 AM",
    "Jan 4, 5:46 AM",
  ]);
});

test("every string from the app passes through the provider", () => {
  show(<RelativeTime at={NOW} prefix="Seen by ann" titlePrefix="ann" />, {
    formatText: (text) => text.replace("ann", "•••"),
  });
  expect(time()?.textContent).toBe("Seen by ••• just now");
  expect(time()?.title).toStartWith("••• ");
});

test("one timer serves every time on the page, and stops with the last one", () => {
  let now = NOW;
  const clock = () => now;
  const idle = jest.getTimerCount();
  const { unmount } = show(
    <>
      <RelativeTime at={NOW - 8000} />
      <RelativeTime at={NOW - 9000} />
      <RelativeTime at={NOW + 95_000} />
    </>,
    { now: clock },
  );
  const texts = () => [...document.querySelectorAll("time")].map((one) => one.textContent);
  const pass = (seconds: number) =>
    act(() => {
      for (let second = 0; second < seconds; second += 1) {
        now += 1000;
        jest.advanceTimersByTime(1000);
      }
    });
  expect(texts()).toEqual(["8 s ago", "9 s ago", "in 1 min"]);
  pass(1);
  expect(texts()).toEqual(["9 s ago", "10 s ago", "in 1 min"]);
  pass(36);
  expect(texts()).toEqual(["45 s ago", "46 s ago", "in 58 s"]);
  pass(15);
  expect(texts()).toEqual(["1 min ago", "1 min ago", "in 43 s"]);
  expect(jest.getTimerCount() - idle).toBe(1);
  unmount();
  expect(jest.getTimerCount() - idle).toBe(0);
});

test("an old time is drawn again only when its words change", () => {
  let now = NOW;
  const clock = () => now;
  let draws = 0;
  // The provider changes text as it draws, so this counts draws.
  show(<RelativeTime at={NOW - 90 * MINUTE} prefix="Seen" />, {
    now: clock,
    formatText: (text) => {
      draws += 1;
      return text;
    },
  });
  const before = draws;
  const pass = (minutes: number) => {
    for (let second = 0; second < minutes * 60; second += 1) {
      act(() => {
        now += 1000;
        jest.advanceTimersByTime(1000);
      });
    }
  };
  pass(29);
  expect(draws - before).toBe(0);
  expect(time()?.textContent).toBe("Seen 1 h ago");
  pass(1.5);
  expect(draws - before).toBe(1);
  expect(time()?.textContent).toBe("Seen 2 h ago");
});

test("a moment of its own needs no timer", () => {
  const idle = jest.getTimerCount();
  show(<RelativeTime at={NOW - MINUTE} now={NOW + MINUTE} />);
  expect(time()?.textContent).toBe("2 min ago");
  expect(jest.getTimerCount()).toBe(idle);
});

test("a server sets no timer, and the browser's first draw matches its page", async () => {
  const idle = jest.getTimerCount();
  const errors = spyOn(console, "error").mockImplementation(() => {});
  try {
    const page = (now: number, serverNow: number) => (
      <PergolaProvider now={() => now} serverNow={serverNow} {...ZONE}>
        <RelativeTime at={NOW - 8000} />
      </PergolaProvider>
    );
    const box = document.createElement("div");
    box.innerHTML = renderToString(page(NOW, NOW));
    expect(box.textContent).toBe("8 s ago");
    expect(jest.getTimerCount()).toBe(idle);
    document.body.append(box);
    const root = await act(async () => hydrateRoot(box, page(NOW + 3000, NOW)));
    expect(box.textContent).toBe("11 s ago");
    expect(errors).not.toHaveBeenCalled();
    act(() => root.unmount());
    box.remove();
  } finally {
    errors.mockRestore();
  }
});

test("works without a provider", () => {
  render(<RelativeTime at={0} dateAfter={false} />);
  expect(screen.getByText(/d ago$/)).toBeTruthy();
});

test("a date gains its year as the year ends where the reader is", () => {
  for (const [timeZone, newYear] of [
    ["UTC", Date.UTC(2027, 0, 1)],
    // Four and three quarter hours west, and 14 hours east.
    ["Pacific/Kiritimati", Date.UTC(2026, 11, 31, 10)],
    ["Asia/Kathmandu", Date.UTC(2026, 11, 31, 18, 15)],
  ] as const) {
    let now = newYear - 10_000;
    const clock = () => now;
    const day = newYear - 60 * DAY;
    const { container, unmount } = show(<RelativeTime at={day} />, {
      locale: "en-US",
      timeZone,
      now: clock,
    });
    expect(container.textContent).not.toContain("2026");
    act(() => {
      for (let second = 0; second < 30; second += 1) {
        now += 1000;
        jest.advanceTimersByTime(1000);
      }
    });
    expect(container.textContent).toContain("2026");
    unmount();
  }
});
