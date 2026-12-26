import { describe, expect, mock, test } from "bun:test";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Headline } from "../../../index";
import { show } from "../../render";

describe("Headline", () => {
  test("is the page's main heading, or a second one", () => {
    const view = show(<Headline state="good" title="Everything is up" detail="6 items" />);
    expect(screen.getByRole("heading", { level: 1, name: "Everything is up" })).toBeTruthy();
    expect(screen.getByText("6 items")).toBeTruthy();
    view.rerender(<Headline state="good" title="Everything is up" headingLevel={2} />);
    expect(screen.getByRole("heading", { level: 2 })).toBeTruthy();
  });

  test("reads its parts as one sentence", () => {
    show(
      <Headline
        state="problem"
        title={[
          { id: "a", text: "1 taken down" },
          { id: "b", text: "1 failing" },
        ]}
      />,
    );
    expect(screen.getByRole("heading").textContent).toBe("1 taken down, 1 failing");
    expect(screen.queryByRole("button")).toBeNull();
  });

  test("a part that filters is a toggle inside the heading", async () => {
    const onToggle = mock();
    show(
      <Headline
        state="problem"
        title={[{ id: "a", text: "1 taken down", onToggle, pressed: true }]}
      />,
    );
    const toggle = screen.getByRole("button", { name: "1 taken down", pressed: true });
    expect(screen.getByRole("heading").contains(toggle)).toBe(true);
    await userEvent.click(toggle);
    expect(onToggle).toHaveBeenCalledWith(false);
  });

  test("a failed refresh keeps the sentence, marks it stale and offers Retry", async () => {
    const onRetry = mock();
    show(<Headline state="good" title="Everything is up" error="no answer" onRetry={onRetry} />);
    expect(screen.getByRole("heading", { name: "Everything is up" })).toBeTruthy();
    expect(screen.getByText("Stale")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toBe("Could not refresh: no answer");
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  test("a read that failed before any worked is unknown, not loading and not stale", () => {
    const view = show(<Headline state="loading" title="Loading" error="no answer" />);
    expect(screen.getByRole("heading").textContent).toBe("Status unknown");
    expect(screen.queryByText("Stale")).toBeNull();
    view.rerender(<Headline state="good" title={[]} error=" " />);
    expect(screen.getByRole("heading").textContent).toBe("Status unknown");
    expect(screen.getByRole("alert").textContent).toBe("Could not load");
  });

  test("keeps a line for the detail while loading", () => {
    const { container } = show(<Headline state="loading" title="Loading" />);
    expect(container.querySelector("[aria-busy=true]")).toBeTruthy();
    expect(container.querySelector(".pg-skeleton")).toBeTruthy();
  });

  test("hides what the provider hides", () => {
    show(
      <Headline
        state="good"
        eyebrow="a@b.c"
        title={[{ id: "a", text: "a@b.c is up" }]}
        detail="a@b.c"
        error="a@b.c"
      />,
      { formatText: (text) => text.replaceAll("a@b.c", "hidden") },
    );
    expect(document.body.textContent).not.toContain("a@b.c");
  });
});
