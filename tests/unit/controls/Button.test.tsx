import { describe, expect, mock, test } from "bun:test";
import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Button } from "../../../index";
import { expectFocus, show } from "../../render";

describe("Button", () => {
  test("clicks, and passes the event on", async () => {
    const onClick = mock((event: { detail: number }) => event.detail);
    show(<Button onClick={onClick}>Save</Button>);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onClick.mock.results[0]?.value).toBe(1);
  });

  test("never submits a form unless asked", () => {
    show(<Button>Save</Button>);
    expect(screen.getByRole("button").getAttribute("type")).toBe("button");
  });

  test.each([{ busy: true }, { disabled: true }, { disabledReason: "It is sold" }])(
    "%p blocks clicks and keeps focus",
    async (props) => {
      const onClick = mock();
      const view = show(<Button onClick={onClick}>Save</Button>);
      const button = screen.getByRole("button");
      button.focus();
      view.rerender(
        <Button onClick={onClick} {...props}>
          Save
        </Button>,
      );
      await userEvent.click(screen.getByRole("button"));
      await userEvent.keyboard("{Enter}");
      expect(onClick).not.toHaveBeenCalled();
      expect(screen.getByRole("button").getAttribute("aria-disabled")).toBe("true");
      expect(screen.getByRole("button").hasAttribute("disabled")).toBe(false);
    },
  );

  test("stays the focused element when it becomes busy", () => {
    const view = show(<Button>Save</Button>);
    const button = screen.getByRole("button");
    button.focus();
    view.rerender(
      <Button busy busyLabel="Saving">
        Save
      </Button>,
    );
    expectFocus(button);
    expect(button.textContent).toBe("Saving");
    expect(button.getAttribute("aria-busy")).toBe("true");
  });

  test("a blocked submit button does not submit", () => {
    const onSubmit = mock((event: { preventDefault: () => void }) => event.preventDefault());
    show(
      <form onSubmit={onSubmit}>
        <Button type="submit" busy>
          Save
        </Button>
      </form>,
    );
    fireEvent.click(screen.getByRole("button"));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test("writes the reason on the page and ties it to the button", () => {
    show(
      <Button disabledReason="It is sold" aria-describedby="more">
        Delete
      </Button>,
    );
    const reason = screen.getByText("It is sold");
    const button = screen.getByRole("button");
    expect(button.getAttribute("aria-describedby")).toBe(`more ${reason.id}`);
  });

  test("a held Enter key acts once", () => {
    show(<Button>Save</Button>);
    const button = screen.getByRole("button");
    expect(fireEvent.keyDown(button, { key: "Enter" })).toBe(true);
    expect(fireEvent.keyDown(button, { key: "Enter", repeat: true })).toBe(false);
  });

  test("says whether a toggle is on", () => {
    show(<Button pressed={false}>Only mine</Button>);
    expect(screen.getByRole("button", { pressed: false })).toBeTruthy();
  });

  test("shows its words through the provider's text change", () => {
    show(<Button disabledReason="a@b.c owns it">Mail a@b.c</Button>, {
      formatText: (text) => text.replace("a@b.c", "•••"),
    });
    expect(document.body.textContent).toBe("Mail •••••• owns it");
  });
});
