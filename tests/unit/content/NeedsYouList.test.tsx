import { describe, expect, jest, mock, test } from "bun:test";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { type NeedsYouItem, NeedsYouList, PergolaProvider, useNeedsYouRuns } from "../../../index";
import { expectFocus, NOW, show } from "../../render";

const item = (id: string, more: Partial<NeedsYouItem> = {}): NeedsYouItem => ({
  id,
  severity: "overdue",
  title: `The backup of ${id} did not run`,
  ...more,
});

/** An action that ends when the test says so. */
function held() {
  let done: (text: string) => void = () => {};
  let fail: (error: unknown) => void = () => {};
  const run = mock(
    () =>
      new Promise<string>((resolve, reject) => {
        done = resolve;
        fail = reject;
      }),
  );
  return {
    action: { label: "Back up now", run },
    run,
    done: (text: string) => act(async () => done(text)),
    fail: (error: unknown) => act(async () => fail(error)),
  };
}

const button = (name: string) => screen.getByRole("button", { name });
const announced = () => screen.getByRole("status").textContent;

describe("NeedsYouList", () => {
  test("is a named region that keeps the order it is given", () => {
    show(<NeedsYouList items={[item("b"), item("a", { severity: "blocking" })]} />);
    const region = screen.getByRole("region", { name: "Needs you" });
    const rows = within(region).getAllByRole("listitem");
    expect(rows.map((row) => row.textContent?.includes("backup of b"))).toEqual([true, false]);
    expect(region.querySelector(".pg-needs-count")?.textContent).toBe("2");
    expect(region.querySelector(".pg-needs-count")?.getAttribute("data-tone")).toBe("danger");
  });

  test("an item without a severity has no tag and a neutral tone", () => {
    const items = [item("one", { severity: undefined, category: "Alerts" })];
    show(<NeedsYouList items={items} />);
    expect(document.querySelector(".pg-severity")).toBeNull();
    expect(screen.getByText("Alerts")).toBeTruthy();
    expect(document.querySelector<HTMLElement>(".pg-needs-item")?.dataset.tone).toBe("neutral");
    expect(document.querySelector<HTMLElement>(".pg-needs-count")?.dataset.tone).toBe("neutral");
  });

  test("a link and a note, and codes in full", () => {
    show(
      <NeedsYouList
        items={[
          item("a", { action: { label: "Review", href: "/a" }, code: "RD-7F3A-91C2-04BE" }),
          item("b", { action: { note: "Start the worker" } }),
          item("c", { action: { label: "Guide", href: "https://example.com", external: true } }),
        ]}
      />,
    );
    const link = screen.getByRole("link", { name: "Review: The backup of a did not run" });
    expect(link.getAttribute("href")).toBe("/a");
    expect(screen.getByText("RD-7F3A-91C2-04BE")).toBeTruthy();
    expect(screen.getByText("Start the worker")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Guide.*new tab/ }).getAttribute("target")).toBe(
      "_blank",
    );
  });

  test("runs an action once, however often it is pressed", async () => {
    const work = held();
    show(<NeedsYouList items={[item("a", { action: work.action })]} />);
    const start = button("Back up now: The backup of a did not run");
    await userEvent.dblClick(start);
    expect(work.run).toHaveBeenCalledTimes(1);
    expect(start.getAttribute("aria-busy")).toBe("true");
    await work.done("Backed up");
    expect(start.getAttribute("aria-busy")).toBeNull();
    expect(screen.getByText("Backed up")).toBeTruthy();
    await userEvent.click(start);
    expect(work.run).toHaveBeenCalledTimes(2);
  });

  test("a failure shows under its item and can be tried again", async () => {
    const work = held();
    show(<NeedsYouList items={[item("a", { action: work.action })]} />);
    const start = button("Back up now: The backup of a did not run");
    await userEvent.click(start);
    await work.fail(new Error("The disk is full"));
    expect(within(screen.getByRole("listitem")).getByText("The disk is full")).toBeTruthy();
    expect(announced()).toBe("The backup of a did not run: The disk is full");
    await userEvent.click(start);
    expect(work.run).toHaveBeenCalledTimes(2);
  });

  test("what was announced goes when the app masks its text, and is not read again", async () => {
    const work = held();
    let hide = false;
    const formatText = (text: string) => (hide ? text.replaceAll(/\S+@\S+/g, "(hidden)") : text);
    const list = () => (
      <PergolaProvider now={() => NOW} formatText={(text) => formatText(text)}>
        <NeedsYouList
          items={[item("a", { title: "Sign in as ann@example.com", action: work.action })]}
        />
      </PergolaProvider>
    );
    const view = render(list());
    await userEvent.click(button("Back up now: Sign in as ann@example.com"));
    await work.fail(new Error("No answer from bob@example.com"));
    expect(announced()).toBe("Sign in as ann@example.com: No answer from bob@example.com");
    view.rerender(list());
    expect(announced()).toBe("Sign in as ann@example.com: No answer from bob@example.com");
    hide = true;
    view.rerender(list());
    // Other words there would be news, and this result is an old one.
    expect(announced()).toBe("");
    expect(document.body.innerHTML).not.toContain("@");
    hide = false;
    view.rerender(list());
    expect(announced()).toBe("");
    await userEvent.click(button("Back up now: Sign in as ann@example.com"));
    await work.done("Signed in");
    expect(announced()).toBe("Sign in as ann@example.com: Signed in");
  });

  test("a failure without a reason still says so", async () => {
    const work = held();
    show(<NeedsYouList items={[item("a", { action: work.action })]} />);
    await userEvent.click(button("Back up now: The backup of a did not run"));
    await work.fail(undefined);
    expect(screen.getByText("That did not work")).toBeTruthy();
  });

  test("a result outlives its item, takes its focus, and is announced once", async () => {
    const work = held();
    const items = [item("a", { action: work.action }), item("b")];
    const view = show(<NeedsYouList items={items} />);
    await userEvent.click(button("Back up now: The backup of a did not run"));
    await work.done("Backed up");
    const region = screen.getByRole("status");
    const spoken = region.firstChild;
    expect(announced()).toBe("The backup of a did not run: Backed up");

    view.rerender(<NeedsYouList items={items.slice(1)} />);
    const [result] = screen.getAllByRole("listitem");
    expect(result?.textContent).toContain("Backed up");
    expectFocus(result?.querySelector("[tabindex]") ?? null);
    view.rerender(<NeedsYouList items={[]} />);
    expect(screen.getByText("Backed up")).toBeTruthy();
    expect(screen.getByText("Nothing needs you right now")).toBeTruthy();
    expect(screen.getByRole("status") === region && region.firstChild === spoken).toBe(true);
  });

  test("an item stays while its action runs, so focus never drops to the page", async () => {
    const work = held();
    const items = [item("b"), item("a", { action: work.action })];
    const view = show(
      <main id="pg-main" tabIndex={-1}>
        <NeedsYouList items={items} />
      </main>,
    );
    const start = button("Back up now: The backup of a did not run");
    await userEvent.click(start);
    view.rerender(
      <main id="pg-main" tabIndex={-1}>
        <NeedsYouList items={items.slice(0, 1)} />
      </main>,
    );
    expectFocus(start);
    expect(start.getAttribute("aria-busy")).toBe("true");
    // It is on its way out, so it does not count any more.
    expect(document.querySelector(".pg-needs-count")?.textContent).toBe("1");
    await work.done("Backed up");
    expect(start.isConnected).toBe(false);
    expect(document.activeElement?.textContent).toContain("Backed up");
  });

  /** An app that drops the item itself, as soon as its action starts or a moment later. */
  function Dropping({ work, at }: { work: ReturnType<typeof held>; at: "once" | "later" }) {
    const [items, setItems] = useState(["b", "a"]);
    const drop = () => setItems((all) => all.filter((id) => id !== "a"));
    const run = () => {
      if (at === "once") drop();
      return work.run();
    };
    const list = items.map((id) =>
      item(id, id === "a" ? { action: { label: "Back up now", run } } : {}),
    );
    return (
      <main id="pg-main" tabIndex={-1}>
        <NeedsYouList items={list} />
        <button type="button" onClick={drop}>
          Refresh
        </button>
        <button type="button" onClick={() => setItems(["a", "b"])}>
          Bring back
        </button>
      </main>
    );
  }
  test.each(["once", "later"] as const)(
    "a failure stays with its item, which the app dropped %s, and so does the focus",
    async (at) => {
      const work = held();
      show(<Dropping work={work} at={at} />);
      const start = button("Back up now: The backup of a did not run");
      await userEvent.click(start);
      if (at === "later") fireEvent.click(button("Refresh"));
      expect(start.isConnected).toBe(true);
      expect(start.getAttribute("aria-busy")).toBe("true");
      expectFocus(start);
      await work.fail(new Error("The disk is full"));
      expectFocus(start);
      const row = start.closest("li") as HTMLElement;
      expect(within(row).getByText("The disk is full")).toBeTruthy();
      expect(announced()).toBe("The backup of a did not run: The disk is full");
      // It needs somebody again.
      expect(document.querySelector(".pg-needs-count")?.textContent).toBe("2");
      fireEvent.click(button("Bring back"));
      expect(screen.getAllByText("The disk is full")).toHaveLength(1);
      fireEvent.click(button("Refresh"));
      await userEvent.click(start);
      expect(work.run).toHaveBeenCalledTimes(2);
      expect(screen.queryByText("The disk is full")).toBeNull();
      await work.done("Backed up");
      expect(start.isConnected).toBe(false);
      expect(document.activeElement?.textContent).toContain("Backed up");
    },
  );

  test("the only item, dropped and failed, is not called nothing", async () => {
    const work = held();
    const view = show(<NeedsYouList items={[item("a", { action: work.action })]} empty={null} />);
    await userEvent.click(button("Back up now: The backup of a did not run"));
    view.rerender(<NeedsYouList items={[]} />);
    await work.fail(new Error("The disk is full"));
    expect(screen.getByText("The disk is full")).toBeTruthy();
    expect(screen.queryByText("Nothing needs you right now")).toBeNull();
  });

  test("two items dropped together keep their order, and so the focus", async () => {
    const [first, second] = [held(), held()];
    const items = [item("a", { action: first.action }), item("b", { action: second.action })];
    const view = show(<NeedsYouList items={items} />);
    await userEvent.click(button("Back up now: The backup of b did not run"));
    await userEvent.click(button("Back up now: The backup of a did not run"));
    view.rerender(<NeedsYouList items={[]} />);
    expect(screen.getAllByRole("listitem").map((row) => row.textContent?.includes("of a"))).toEqual(
      [true, false],
    );
    expectFocus(button("Back up now: The backup of a did not run"));
  });

  test("an item that comes back does not carry the result of the last time", async () => {
    const work = held();
    const items = [item("a", { action: work.action })];
    const view = show(<NeedsYouList items={items} />);
    await userEvent.click(button("Back up now: The backup of a did not run"));
    await work.done("Backed up");
    expect(screen.getByText("Backed up")).toBeTruthy();
    view.rerender(<NeedsYouList items={[]} />);
    expect(screen.getByText("Backed up")).toBeTruthy();
    view.rerender(<NeedsYouList items={items} />);
    expect(screen.queryByText("Backed up")).toBeNull();
    await userEvent.click(button("Back up now: The backup of a did not run"));
    await work.done("Backed up again");
    expect(screen.getByText("Backed up again")).toBeTruthy();
  });

  test("an item that leaves before its answer still hands over the focus", async () => {
    const work = held();
    const view = show(<NeedsYouList items={[item("a", { action: work.action })]} />);
    await userEvent.click(button("Back up now: The backup of a did not run"));
    view.rerender(<NeedsYouList items={[]} />);
    await work.done("Backed up");
    expectFocus(screen.getByRole("listitem").querySelector("[tabindex]"));
  });

  test("a result does not take focus from where the reader went", async () => {
    const work = held();
    const items = [
      item("a", { action: work.action }),
      item("b", { action: { label: "Go", href: "/b" } }),
    ];
    const view = show(<NeedsYouList items={items} />);
    await userEvent.click(button("Back up now: The backup of a did not run"));
    await work.done("Backed up");
    const link = screen.getByRole("link");
    link.focus();
    view.rerender(<NeedsYouList items={items.slice(1)} />);
    expectFocus(link);
  });

  test("runs kept above the list survive it, and end after ten minutes", async () => {
    const work = held();
    let now = NOW;
    function Page({ shown, items }: { shown: boolean; items: NeedsYouItem[] }) {
      const runs = useNeedsYouRuns();
      return shown ? <NeedsYouList items={items} runs={runs} /> : null;
    }
    const items = [item("a", { action: work.action })];
    const view = show(<Page shown items={items} />, { now: () => now });
    await userEvent.click(button("Back up now: The backup of a did not run"));
    await work.done("Backed up");
    view.rerender(<Page shown={false} items={[]} />);
    view.rerender(<Page shown items={[]} />);
    expect(screen.getByText("Backed up")).toBeTruthy();
    expect(announced()).toBe("");
    now += 10 * 60 * 1000 + 1;
    await act(() => new Promise((resolve) => setTimeout(resolve, 1100)));
    view.rerender(<Page shown items={[]} />);
    expect(screen.queryByText("Backed up")).toBeNull();
  });

  test("calm, silent and hidden when nothing waits", () => {
    const view = show(<NeedsYouList items={[]} />);
    expect(screen.getByText("Nothing needs you right now")).toBeTruthy();
    expect(announced()).toBe("");
    view.rerender(<NeedsYouList items={[]} empty="All done" />);
    expect(screen.getByText("All done")).toBeTruthy();
    view.rerender(<NeedsYouList items={[]} empty={null} />);
    expect(screen.queryByRole("region")).toBeNull();
  });

  test("the first load and a failed one never say that nothing waits", () => {
    const view = show(<NeedsYouList items={[]} loading />);
    expect(screen.getByRole("region").getAttribute("aria-busy")).toBe("true");
    expect(screen.queryByText("Nothing needs you right now")).toBeNull();
    view.rerender(<NeedsYouList items={[]} error="no answer" />);
    expect(screen.getByRole("alert").textContent).toContain("no answer");
    expect(screen.queryByText("Nothing needs you right now")).toBeNull();
  });

  test("a refresh of an empty list keeps the calm line", () => {
    const view = show(<NeedsYouList items={[]} />);
    view.rerender(<NeedsYouList items={[]} loading />);
    expect(screen.getByText("Nothing needs you right now")).toBeTruthy();
    expect(document.querySelector(".pg-skeleton")).toBeNull();
    view.rerender(<NeedsYouList items={[]} error="no answer" />);
    expect(screen.getByText("Nothing needs you right now")).toBeTruthy();
    expect(screen.getByText("Stale")).toBeTruthy();
  });

  test("shows a few, then the rest", async () => {
    show(<NeedsYouList items={["a", "b", "c"].map((id) => item(id))} limit={1} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    await userEvent.click(button("+2 more"));
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    await userEvent.click(button("Show fewer"));
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
  });

  test("hides what the provider hides, in results and names too", async () => {
    const work = held();
    const secret = item("a@b.c", { detail: "a@b.c", category: "a@b.c", action: work.action });
    show(<NeedsYouList items={[secret]} />, {
      formatText: (text) => text.replaceAll("a@b.c", "hidden"),
    });
    await userEvent.click(button("Back up now: The backup of hidden did not run"));
    await work.done("Backed up a@b.c");
    expect(document.body.innerHTML).not.toContain("a@b.c");
  });
});

test("a failure whose item has gone leaves after ten minutes, and the clock rests then", async () => {
  jest.useFakeTimers();
  try {
    let now = NOW;
    let draws = 0;
    const seen: { runs?: ReturnType<typeof useNeedsYouRuns> } = {};
    function Page({ items }: { items: NeedsYouItem[] }) {
      seen.runs = useNeedsYouRuns();
      draws += 1;
      return <NeedsYouList items={items} runs={seen.runs} />;
    }
    const run = () => Promise.reject(new Error("The disk is full"));
    const items = [item("a", { action: { label: "Fix", run } })];
    const view = show(<Page items={items} />, { now: () => now });
    await act(async () => seen.runs?.start(items[0] as NeedsYouItem));
    view.rerender(<Page items={[]} />);
    const pass = (minutes: number) =>
      act(() => {
        for (let step = 0; step < minutes * 2; step += 1) {
          now += 30_000;
          jest.advanceTimersByTime(30_000);
        }
      });
    pass(9);
    expect(screen.getByText("The disk is full")).toBeTruthy();
    pass(2);
    expect(screen.queryByText("The disk is full")).toBeNull();
    const before = draws;
    pass(30);
    expect(draws).toBe(before);
  } finally {
    jest.useRealTimers();
  }
});

test("a result that has expired is forgotten, and nothing is drawn for it any more", async () => {
  jest.useFakeTimers();
  try {
    let now = NOW;
    let draws = 0;
    const seen: { runs?: ReturnType<typeof useNeedsYouRuns> } = {};
    function Page() {
      seen.runs = useNeedsYouRuns();
      draws += 1;
      return null;
    }
    const clock = () => now;
    show(<Page />, { now: clock });
    const pass = (minutes: number) =>
      act(() => {
        for (let step = 0; step < minutes * 2; step += 1) {
          now += 30_000;
          jest.advanceTimersByTime(30_000);
        }
      });
    await act(async () => {
      seen.runs?.start(item("a", { action: { label: "Fix", run: async () => "Fixed" } }));
    });
    expect(seen.runs?.finished).toHaveLength(1);
    pass(12);
    expect(seen.runs?.finished).toEqual([]);
    const before = draws;
    pass(30);
    expect(draws).toBe(before);
  } finally {
    jest.useRealTimers();
  }
});
