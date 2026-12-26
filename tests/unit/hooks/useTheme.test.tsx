import { expect, mock, test } from "bun:test";
import { act, screen } from "@testing-library/react";
import { useTheme } from "../../../index";
import { show } from "../../render";

function Theme() {
  const { choice, mode, setChoice } = useTheme();
  return (
    <button type="button" onClick={() => setChoice("light")}>
      {choice} {mode}
    </button>
  );
}

test("keeps the choice under the app's key and tells the app", () => {
  const onChange = mock();
  localStorage.setItem("app.theme", '{"state":{"theme":"dark"}}');
  show(<Theme />, { theme: { storageKey: "app.theme", onChange } });
  expect(screen.getByRole("button").textContent).toBe("dark dark");
  expect(onChange).not.toHaveBeenCalled();
  act(() => screen.getByRole("button").click());
  expect(screen.getByRole("button").textContent).toBe("light light");
  expect(localStorage.getItem("app.theme")).toBe("light");
  expect(document.documentElement.getAttribute("data-pg-mode")).toBe("light");
  expect(onChange).toHaveBeenCalledWith({ choice: "light", mode: "light" });
});

test("follows another tab", () => {
  show(<Theme />);
  localStorage.setItem("pergola.theme", "light");
  act(() => {
    window.dispatchEvent(new StorageEvent("storage", { key: "pergola.theme" }));
  });
  expect(screen.getByRole("button").textContent).toBe("light light");
});
