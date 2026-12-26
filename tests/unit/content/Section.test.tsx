import { describe, expect, mock, test } from "bun:test";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Section } from "../../../index";
import { show } from "../../render";

const rows = <p>two rows</p>;

describe("Section", () => {
  test("is a region named by its heading", () => {
    show(
      <Section title="Items" count={6} headingLevel={3}>
        {rows}
      </Section>,
    );
    expect(screen.getByRole("region", { name: "Items" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 3, name: "Items" })).toBeTruthy();
  });

  test("without a title it takes its name from aria-label", () => {
    show(<Section aria-label="Preview">{rows}</Section>);
    expect(screen.getByRole("region", { name: "Preview" })).toBeTruthy();
    expect(screen.queryByRole("heading")).toBeNull();
  });

  test("the first load shows a placeholder and says it is loading", () => {
    show(
      <Section title="Items" loading>
        {[]}
      </Section>,
    );
    expect(screen.getByRole("region").getAttribute("aria-busy")).toBe("true");
    expect(screen.getByText("Loading")).toBeTruthy();
    expect(document.querySelector(".pg-skeleton")).toBeTruthy();
  });

  test("a refresh keeps the content", () => {
    show(
      <Section title="Items" loading>
        {rows}
      </Section>,
    );
    expect(screen.getByText("two rows")).toBeTruthy();
    expect(document.querySelector(".pg-skeleton")).toBeNull();
  });

  test("a failed first load takes the body's place, with Retry", async () => {
    const onRetry = mock();
    show(<Section title="Items" error="no answer" onRetry={onRetry} />);
    expect(screen.getByRole("alert").textContent).toContain("Could not load: no answer");
    expect(screen.queryByText("Stale")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  test("a failed refresh keeps the content and marks it stale", () => {
    show(
      <Section title="Items" error="no answer">
        {rows}
      </Section>,
    );
    expect(screen.getByText("two rows")).toBeTruthy();
    expect(screen.getByText("Stale")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toBe("Could not refresh: no answer");
    expect(screen.queryByRole("button")).toBeNull();
  });

  test("a section without a title says that it is stale, too", () => {
    show(
      <Section aria-label="Items" stale>
        {rows}
      </Section>,
    );
    expect(screen.getByText("Stale")).toBeTruthy();
  });

  test("an error without a reason still says something", () => {
    show(<Section title="Items" error=" " />);
    expect(screen.getByRole("alert").textContent).toBe("Could not load");
  });

  test("not loaded is quiet, and an empty section draws no frame", () => {
    const view = show(<Section title="Items" unavailable />);
    expect(screen.getByText("Not loaded")).toBeTruthy();
    view.rerender(<Section title="Items" />);
    expect(document.querySelector(".pg-section-body")).toBeNull();
  });

  test("hides what the provider hides, in the title and in the error", () => {
    show(<Section title="a@b.c" error="a@b.c was refused" />, {
      formatText: (text) => text.replaceAll("a@b.c", "hidden"),
    });
    expect(document.body.textContent).not.toContain("a@b.c");
  });
});
