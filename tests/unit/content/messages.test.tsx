import { describe, expect, mock, spyOn, test } from "bun:test";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { Button, Callout, EmptyState, ErrorBoundary, ErrorState } from "../../../index";
import { expectFocus, show } from "../../render";

describe("Callout", () => {
  test("only danger speaks by itself, and announce changes either", () => {
    const view = show(<Callout tone="danger">Down</Callout>);
    expect(screen.getByRole("alert").textContent).toBe("Down");
    view.rerender(<Callout tone="warning">Slow</Callout>);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
    view.rerender(
      <Callout tone="warning" announce="soon">
        Slow
      </Callout>,
    );
    expect(screen.getByRole("status")).toBeTruthy();
    view.rerender(
      <Callout tone="danger" announce="off">
        Down
      </Callout>,
    );
    expect(screen.queryByRole("alert")).toBeNull();
  });

  test("drawing it again changes nothing that would be read again", () => {
    const draw = () => (
      <Callout tone="danger" title="Down" action={<Button>Retry</Button>}>
        No answer
      </Callout>
    );
    const view = show(draw());
    const changes: MutationRecord[] = [];
    const watcher = new MutationObserver((records) => changes.push(...records));
    watcher.observe(screen.getByRole("alert"), {
      childList: true,
      characterData: true,
      subtree: true,
    });
    view.rerender(draw());
    changes.push(...watcher.takeRecords());
    watcher.disconnect();
    expect(changes).toHaveLength(0);
    expect(screen.getByRole("alert").getAttribute("aria-atomic")).toBe("false");
  });

  test("can take focus, and closes only when the app says how", async () => {
    const ref = createRef<HTMLDivElement>();
    const onDismiss = mock();
    const view = show(<Callout ref={ref}>Refused</Callout>);
    expect(screen.queryByRole("button")).toBeNull();
    ref.current?.focus();
    expectFocus(ref.current);
    view.rerender(<Callout onDismiss={onDismiss}>Refused</Callout>);
    await userEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});

describe("EmptyState", () => {
  test("says no match politely, and nothing yet silently", () => {
    const view = show(<EmptyState kind="no-match" title="Nothing matches" />);
    expect(screen.getByRole("status").textContent).toBe("Nothing matches");
    view.rerender(<EmptyState title="No alerts yet">They show up here.</EmptyState>);
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByRole("heading")).toBeNull();
  });

  test("a page has a main heading", () => {
    show(<EmptyState look="page" title="Page not found" />);
    expect(screen.getByRole("heading", { level: 1, name: "Page not found" })).toBeTruthy();
  });
});

describe("ErrorState", () => {
  test("is an alert with the whole message, and Retry only when given", async () => {
    const onRetry = mock();
    const view = show(<ErrorState error="The server said no" />);
    expect(screen.getByRole("alert").textContent).toBe("Could not loadThe server said no");
    expect(screen.queryByRole("button")).toBeNull();
    view.rerender(<ErrorState error="The server said no" onRetry={onRetry} />);
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    view.rerender(<ErrorState error="The server said no" onRetry={onRetry} retrying />);
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  test("a note that changes is not part of the alert", () => {
    show(<ErrorState title="You are offline" note="Trying again in 3 s" />);
    expect(screen.getByRole("alert").textContent).toBe("You are offline");
    expect(screen.getByText("Trying again in 3 s")).toBeTruthy();
  });
});

describe("ErrorBoundary", () => {
  function Fragile({ broken }: { broken: boolean }) {
    if (broken) throw new Error("items is not a list");
    return <p>fine</p>;
  }

  test("shows the crash, reports it, and tries again", async () => {
    const quiet = spyOn(console, "error").mockImplementation(() => {});
    const onError = mock();
    let broken = true;
    const Part = () => <Fragile broken={broken} />;
    show(
      <ErrorBoundary onError={onError}>
        <Part />
      </ErrorBoundary>,
    );
    expect(screen.getByRole("alert").textContent).toContain("items is not a list");
    expect(onError).toHaveBeenCalledTimes(1);
    broken = false;
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(screen.getByText("fine")).toBeTruthy();
    quiet.mockRestore();
  });

  test("starts over when its key changes, and takes a fallback", () => {
    const quiet = spyOn(console, "error").mockImplementation(() => {});
    const draw = (path: string, broken: boolean) => (
      <ErrorBoundary resetKey={path} fallback={(error) => <p>caught {error.message}</p>}>
        <Fragile broken={broken} />
      </ErrorBoundary>
    );
    const view = show(draw("/a", true));
    expect(screen.getByText("caught items is not a list")).toBeTruthy();
    view.rerender(draw("/a", false));
    expect(screen.queryByText("fine")).toBeNull();
    view.rerender(draw("/b", false));
    expect(screen.getByText("fine")).toBeTruthy();
    quiet.mockRestore();
  });
});
