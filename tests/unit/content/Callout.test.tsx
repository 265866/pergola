import { describe, expect, mock, test } from "bun:test";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { Button, Callout } from "../../../index";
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

  test("takes a color of the app's own", () => {
    show(
      <Callout color="purple" announce="off">
        Moved
      </Callout>,
    );
    const box = screen.getByText("Moved").closest<HTMLElement>(".pg-callout");
    expect(box?.style.getPropertyValue("--pg-tone")).toBe("purple");
    expect(box?.dataset.colored).toBe("true");
  });
});
