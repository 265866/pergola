import { describe, expect, mock, test } from "bun:test";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  Badge,
  SEVERITY_TONE,
  type Severity,
  SeverityTag,
  StatusDot,
  StatusLabel,
} from "../../../index";
import { show } from "../../render";

describe("StatusLabel", () => {
  const look = () => document.querySelector(".pg-status")?.getAttribute("data-look");

  test("is quiet for what is fine and a pill for the rest", () => {
    const view = show(<StatusLabel tone="ok">Up</StatusLabel>);
    expect(look()).toBe("dot");
    view.rerender(<StatusLabel tone="danger">Down</StatusLabel>);
    expect(look()).toBe("pill");
    view.rerender(
      <StatusLabel tone="danger" look="dot">
        Down
      </StatusLabel>,
    );
    expect(look()).toBe("dot");
  });

  test("writes the words as given, and has no live region", () => {
    show(<StatusLabel tone="info">transferFrom(address)</StatusLabel>);
    expect(document.querySelector(".pg-status")?.textContent).toBe("transferFrom(address)");
    expect(screen.queryByRole("status")).toBeNull();
  });

  test("text that may be cut is whole in the tooltip", () => {
    show(
      <StatusLabel tone="info" overflow="cut">
        A long one
      </StatusLabel>,
    );
    expect(screen.getByTitle("A long one")).toBeTruthy();
  });
});

describe("StatusDot", () => {
  test("is an image with a label, and hidden without one", () => {
    const view = show(<StatusDot tone="ok" label="up" />);
    expect(screen.getByRole("img", { name: "up" })).toBeTruthy();
    view.rerender(<StatusDot tone="ok" />);
    expect(screen.queryByRole("img")).toBeNull();
    expect(document.querySelector(".pg-dot")?.getAttribute("aria-hidden")).toBe("true");
  });
});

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

describe("Badge", () => {
  test("is plain text, a link or a toggle", async () => {
    const view = show(<Badge>latest</Badge>);
    expect(screen.queryByRole("button")).toBeNull();
    view.rerender(<Badge href="/v2">v2</Badge>);
    expect(screen.getByRole("link", { name: "v2" }).getAttribute("href")).toBe("/v2");
    const onPressedChange = mock();
    view.rerender(
      <Badge pressed onPressedChange={onPressedChange}>
        drafts
      </Badge>,
    );
    await userEvent.click(screen.getByRole("button", { name: "drafts", pressed: true }));
    expect(onPressedChange).toHaveBeenCalledWith(false);
  });
});
