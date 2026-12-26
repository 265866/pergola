import { describe, expect, mock, test } from "bun:test";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { type Segment, SegmentedControl, type SegmentedControlProps } from "../../../index";
import { expectFocus, show } from "../../render";
import { expectGone } from "./gone";

const options: Segment[] = [
  { value: "a", label: "Alpha" },
  { value: "b", label: "Beta", disabledReason: "Not yet." },
  { value: "c", label: "Gamma", count: 0 },
];
const radio = (name: string) => screen.getByRole("radio", { name });

function Choice(props: Partial<SegmentedControlProps>) {
  const [value, setValue] = useState<string | null>("a");
  return (
    <SegmentedControl label="Kind" options={options} value={value} onChange={setValue} {...props} />
  );
}

describe("SegmentedControl", () => {
  test("is a named radio group with one Tab stop", () => {
    show(<Choice />);
    expect(screen.getByRole("radiogroup", { name: "Kind" })).toBeTruthy();
    const stops = screen.getAllByRole("radio").filter((one) => one.tabIndex === 0);
    expect(stops.map((one) => one.textContent)).toEqual(["Alpha"]);
  });

  test("with nothing chosen, Tab still reaches the first that works", () => {
    show(<Choice value={null} options={[options[1] as Segment, options[2] as Segment]} />);
    expect(radio("Gamma 0").tabIndex).toBe(0);
    expectGone(screen.queryByRole("radio", { checked: true }));
  });

  test("arrows choose, wrap around and skip what is blocked", async () => {
    show(<Choice />);
    radio("Alpha").focus();
    await userEvent.keyboard("{ArrowRight}");
    expectFocus(radio("Gamma 0"));
    expect(radio("Gamma 0").getAttribute("aria-checked")).toBe("true");
    await userEvent.keyboard("{ArrowRight}");
    expect(radio("Alpha").getAttribute("aria-checked")).toBe("true");
    await userEvent.keyboard("{End}{Home}");
    expectFocus(radio("Alpha"));
  });

  test("with arrows that only move, Space chooses", async () => {
    const onChange = mock();
    show(<Choice arrows="focus" value="a" onChange={onChange} />);
    radio("Alpha").focus();
    await userEvent.keyboard("{ArrowRight}");
    expectFocus(radio("Gamma 0"));
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.keyboard(" ");
    expect(onChange).toHaveBeenCalledWith("c");
  });

  test("a blocked option does nothing and says why on the page", async () => {
    const onChange = mock();
    show(<Choice value="a" onChange={onChange} />);
    await userEvent.click(radio("Beta"));
    expect(onChange).not.toHaveBeenCalled();
    const reason = screen.getByText("Not yet.");
    expect(radio("Beta").getAttribute("aria-describedby")).toBe(reason.id);
  });

  test("leaves out empty options, but never the chosen one", () => {
    const view = show(<Choice hideEmpty value="a" />);
    expect(screen.queryByText("Gamma")).toBeNull();
    view.rerender(<Choice hideEmpty value="c" />);
    expect(screen.getByText("Gamma")).toBeTruthy();
  });

  test("with addresses it is a list of links that marks the current one", () => {
    show(
      <SegmentedControl
        label="Status"
        value="b"
        options={[
          { value: "a", label: "All", href: "/?s=a" },
          { value: "b", label: "Failing", count: 1, href: "/?s=b" },
        ]}
      />,
    );
    expectGone(screen.queryByRole("radio"));
    const current = screen.getByRole("link", { name: "Failing 1" });
    expect(current.getAttribute("aria-current")).toBe("true");
    expect(current.getAttribute("href")).toBe("/?s=b");
    expect(screen.getByRole("link", { name: "All" }).hasAttribute("aria-current")).toBe(false);
  });

  test("an icon alone still has its name", () => {
    show(
      <Choice options={[{ value: "a", label: "List", icon: <svg />, iconOnly: true, count: 2 }]} />,
    );
    expect(radio("List 2").title).toBe("List");
  });
});
