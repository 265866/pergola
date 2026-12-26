import { describe, expect, mock, spyOn, test } from "bun:test";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ErrorBoundary, ErrorState } from "../../../index";
import { show } from "../../render";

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
