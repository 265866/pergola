import { describe, expect, test } from "bun:test";
import { screen } from "@testing-library/react";
import { Meter, Progress } from "../../../index";
import { show } from "../../render";

describe("Progress", () => {
  test("says how far, in words when there are some", () => {
    const view = show(<Progress label="Copying" value={3} max={8} valueText="3 of 8" />);
    const bar = () => screen.getByRole("progressbar", { name: "Copying" });
    expect(bar().getAttribute("aria-valuenow")).toBe("3");
    expect(bar().getAttribute("aria-valuetext")).toBe("3 of 8");
    view.rerender(<Progress label="Copying" value={null} />);
    expect(bar().getAttribute("aria-valuenow")).toBeNull();
    view.rerender(<Progress label="Copying" value={12} max={8} />);
    expect(bar().getAttribute("aria-valuenow")).toBe("8");
  });
});

describe("Meter", () => {
  const tone = () => document.querySelector(".pg-meter")?.getAttribute("data-tone");

  test("the order of the limits says which end is bad", () => {
    const high = { warning: 80, danger: 95 };
    const low = { warning: 25, danger: 10 };
    const cases = [
      [50, high, null],
      [80, high, "warning"],
      [95, high, "danger"],
      [50, low, null],
      [25, low, "warning"],
      [0, low, "danger"],
      [100, low, null],
    ] as const;
    for (const [value, thresholds, expected] of cases) {
      const view = show(<Meter label="Disk" value={value} max={100} thresholds={thresholds} />);
      expect([value, tone()]).toEqual([value, expected]);
      view.unmount();
    }
  });

  test("unknown says so, and has no tone", () => {
    show(<Meter label="Disk" value={null} thresholds={{ warning: 0.2, danger: 0.1 }} />);
    expect(screen.getByRole("meter", { name: "Disk" }).getAttribute("aria-valuetext")).toBe(
      "Unknown",
    );
    expect(screen.getByText("Unknown")).toBeTruthy();
    expect(tone()).toBeNull();
  });

  test("parts and the mark are written in a legend", () => {
    show(
      <Meter
        label="By kind"
        max={10}
        value={[
          { id: "a", label: "Copies", value: 4 },
          { id: "b", label: "Models", value: 3 },
        ]}
        marker={{ value: 9, label: "alerts start here" }}
      />,
    );
    const words = screen.getAllByRole("listitem").map((entry) => entry.textContent);
    expect(words).toEqual(["Copies", "Models", "alerts start here"]);
    expect(screen.getByRole("meter").getAttribute("aria-valuenow")).toBe("7");
  });
});

test("a value is given to a screen reader as it is, and never outside of the scale", () => {
  const now = (role: string) => screen.getByRole(role).getAttribute("aria-valuenow");
  for (const [value, shown] of [
    [28, "28"],
    [55, "55"],
    [140, "100"],
    [-3, "0"],
  ] as const) {
    const { unmount } = show(
      <>
        <Meter label="Storage" value={value} max={100} />
        <Progress label="Copying" value={value} max={100} />
      </>,
    );
    expect([now("meter"), now("progressbar")]).toEqual([shown, shown]);
    unmount();
  }
});
