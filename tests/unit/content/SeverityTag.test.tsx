import { describe, expect, test } from "bun:test";
import { screen } from "@testing-library/react";
import { SEVERITY_TONE, type Severity, SeverityTag } from "../../../index";
import { show } from "../../render";

describe("SeverityTag", () => {
  test("has a word for every severity", () => {
    for (const severity of Object.keys(SEVERITY_TONE) as Severity[]) {
      const view = show(<SeverityTag severity={severity} />);
      expect(view.container.textContent).not.toBe("");
      view.unmount();
    }
  });

  test("takes its words from the labels, or from the app", () => {
    const view = show(<SeverityTag severity="at-risk" />);
    expect(screen.getByText("At risk")).toBeTruthy();
    view.rerender(<SeverityTag severity="at-risk" label="Soon" />);
    expect(screen.getByText("Soon")).toBeTruthy();
  });
});
