import { describe, expect, mock, test } from "bun:test";
import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Switch } from "../../../index";
import { show } from "../../render";

const control = () => screen.getByRole("switch", { name: "Send alerts" });

describe("Switch", () => {
  test("asks for the change, and moves only when the app does", async () => {
    const onChange = mock();
    const view = show(<Switch label="Send alerts" checked={false} onChange={onChange} />);
    await userEvent.click(control());
    expect(onChange).toHaveBeenCalledWith(true);
    expect(control().getAttribute("aria-checked")).toBe("false");
    view.rerender(<Switch label="Send alerts" checked onChange={onChange} />);
    expect(control().getAttribute("aria-checked")).toBe("true");
  });

  test("works from its label, Space and Enter", async () => {
    const onChange = mock();
    show(<Switch label="Send alerts" checked={false} onChange={onChange} />);
    await userEvent.click(screen.getByText("Send alerts"));
    control().focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{Enter}");
    expect(onChange).toHaveBeenCalledTimes(3);
    expect(fireEvent.keyDown(control(), { key: "Enter", repeat: true })).toBe(false);
  });

  test.each([{ busy: true }, { lockedReason: "Set by the server." }])(
    "%p ignores presses, keeps focus and still reads as on",
    async (props) => {
      const onChange = mock();
      show(<Switch label="Send alerts" checked onChange={onChange} {...props} />);
      await userEvent.click(control());
      expect(onChange).not.toHaveBeenCalled();
      expect(document.activeElement === control()).toBe(true);
      expect(control().getAttribute("aria-checked")).toBe("true");
      expect(control().getAttribute("aria-disabled")).toBe("true");
    },
  );

  test("says what on and off mean, and why the last change failed", () => {
    show(
      <Switch
        label="Send alerts"
        checked={false}
        onChange={() => {}}
        stateText={{ on: "Running", off: "Paused" }}
        error="The server refused it."
      />,
    );
    expect(screen.getByText("Paused")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toBe("The server refused it.");
  });
});
