import { describe, expect, mock, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SignInScreen, TextField } from "../../../index";
import { expectFocus, show } from "../../render";

const field = <input aria-label="Token" name="token" />;

describe("signing in", () => {
  test("is a main landmark with one heading, and names the window", () => {
    show(<SignInScreen brand="Lookout" title="Sign in" fields={field} />);
    expect(screen.getByRole("main")).toBeTruthy();
    expect(screen.getAllByRole("heading").map((heading) => heading.textContent)).toEqual([
      "Sign in",
    ]);
    expect(document.title).toBe("Sign in · Lookout");
  });

  test("what is typed as a password is never in the page's HTML", async () => {
    function Form() {
      const [token, setToken] = useState("");
      return (
        <SignInScreen
          brand="Lookout"
          title="Sign in"
          onSubmit={async () => {
            throw new Error("Not this one");
          }}
          fields={
            <TextField aria-label="Token" type="password" value={token} onValueChange={setToken} />
          }
        />
      );
    }
    show(<Form />);
    await userEvent.type(screen.getByLabelText("Token"), "not a secret{Enter}");
    expect(screen.getByRole("alert").textContent).toBe("Not this one");
    expect(screen.getByLabelText<HTMLInputElement>("Token").value).toBe("not a secret");
    expect(document.documentElement.outerHTML).not.toContain("not a secret");
  });

  test("the last refusal goes when the next try begins", async () => {
    let end: (error?: Error) => void = () => {};
    const onSubmit = () =>
      new Promise<void>((resolve, reject) => {
        end = (error) => (error ? reject(error) : resolve());
      });
    const screenOf = (error?: string) => (
      <SignInScreen
        brand="Lookout"
        title="Sign in"
        fields={field}
        onSubmit={onSubmit}
        error={error}
      />
    );
    const { rerender } = show(screenOf("You were signed out"));
    expect(screen.getByRole("alert").textContent).toBe("You were signed out");
    const button = screen.getByRole("button");
    for (const why of ["Not this one", "Not that one"]) {
      await userEvent.click(button);
      expect(screen.queryByRole("alert")).toBeNull();
      await act(async () => end(new Error(why)));
      expect(screen.getByRole("alert").textContent).toBe(why);
      expectFocus(screen.getByLabelText("Token"));
    }
    rerender(screenOf());
    await userEvent.click(button);
    await act(async () => end());
    expect(screen.queryByRole("alert")).toBeNull();
  });

  test("names the window as the app says", () => {
    show(<SignInScreen brand="Lookout" title="Sign in" documentTitle="Lookout" fields={field} />);
    expect(document.title).toBe("Lookout");
  });

  test("Enter submits once, and the button is busy until it settles", async () => {
    let finish = () => {};
    const onSubmit = mock(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    show(<SignInScreen brand="Lookout" title="Sign in" fields={field} onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText("Token"), "abc{Enter}{Enter}");
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Signing in" }).getAttribute("aria-busy")).toBe(
      "true",
    );
    await act(async () => finish());
    expect(screen.getByRole("button", { name: "Sign in" })).toBeTruthy();
  });

  test("a failure is shown, and the first field is ready to be typed over", async () => {
    const onSubmit = async () => {
      throw new Error("That token is not valid.");
    };
    show(<SignInScreen brand="Lookout" title="Sign in" fields={field} onSubmit={onSubmit} />);
    const input = screen.getByLabelText<HTMLInputElement>("Token");
    await userEvent.type(input, "wrong");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByText(/That token is not valid\./)).toBeTruthy();
    expectFocus(input);
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, 5]);
    expect(input.value).toBe("wrong");
  });

  test("what was typed while the answer was on its way is not selected", async () => {
    let fail = () => {};
    const onSubmit = () =>
      new Promise<void>((_, reject) => {
        fail = () => reject(new Error("That token is not valid."));
      });
    show(<SignInScreen brand="Lookout" title="Sign in" fields={field} onSubmit={onSubmit} />);
    const input = screen.getByLabelText<HTMLInputElement>("Token");
    await userEvent.type(input, "wrong{Enter}");
    await userEvent.type(input, " no");
    await act(async () => fail());
    expectFocus(input);
    await userEvent.keyboard("w");
    expect(input.value).toBe("wrong now");
  });

  test("a late refusal leaves whoever has gone on alone", async () => {
    let fail = () => {};
    const onSubmit = () =>
      new Promise<void>((_, reject) => {
        fail = () => reject(new Error("That did not match."));
      });
    const fields = (
      <>
        <input aria-label="User" defaultValue="ann" />
        <input aria-label="Password" type="password" />
      </>
    );
    const user = () => screen.getByLabelText<HTMLInputElement>("User");
    const password = () => screen.getByLabelText<HTMLInputElement>("Password");
    const start = () =>
      show(<SignInScreen brand="Lookout" title="Sign in" fields={fields} onSubmit={onSubmit} />);

    // Typed on in the field it was sent from.
    let view = start();
    await userEvent.type(password(), "wrong{Enter}");
    await userEvent.type(password(), "er");
    await act(async () => fail());
    expectFocus(password());
    await userEvent.keyboard("!");
    expect([user().value, password().value]).toEqual(["ann", "wronger!"]);
    view.unmount();

    // Gone to another field, or out of the form.
    view = start();
    await userEvent.type(password(), "wrong");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await userEvent.click(password());
    password().setSelectionRange(1, 2);
    await act(async () => fail());
    expectFocus(password());
    expect([password().selectionStart, password().selectionEnd]).toEqual([1, 2]);
    view.unmount();

    // Gone and come back, without a change.
    view = start();
    await userEvent.type(password(), "wrong{Enter}");
    await userEvent.tab({ shift: true });
    await userEvent.tab();
    password().setSelectionRange(2, 2);
    await act(async () => fail());
    expectFocus(password());
    expect([password().selectionStart, password().selectionEnd]).toEqual([2, 2]);
    view.unmount();

    // Changed something and come back to the button.
    view = start();
    await userEvent.type(password(), "wrong");
    const button = screen.getByRole("button", { name: "Sign in" });
    await userEvent.click(button);
    await userEvent.type(password(), "er");
    button.focus();
    await act(async () => fail());
    expectFocus(button);
    view.unmount();

    // Still waiting.
    start();
    await userEvent.type(password(), "wrong{Enter}");
    await act(async () => fail());
    expectFocus(user());
    expect([user().selectionStart, user().selectionEnd]).toEqual([0, 3]);
  });

  test("the same failure twice is new to a screen reader each time", async () => {
    const onSubmit = async () => {
      throw new Error("No.");
    };
    show(<SignInScreen brand="Lookout" title="Sign in" fields={field} onSubmit={onSubmit} />);
    const press = () => userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await press();
    const first = screen.getByText(/No\./);
    await press();
    expect(first.isConnected).toBe(false);
    expect(screen.getByText(/No\./)).toBeTruthy();
  });

  test("a failure without words still says something", async () => {
    const onSubmit = () => Promise.reject(new Error(""));
    show(<SignInScreen brand="Lookout" title="Sign in" fields={field} onSubmit={onSubmit} />);
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByText(/Could not sign in/)).toBeTruthy();
  });

  test("the field skips what cannot be typed in", async () => {
    show(
      <SignInScreen
        brand="Lookout"
        title="Sign in"
        onSubmit={() => Promise.reject(new Error("No."))}
        fields={
          <>
            <input type="hidden" name="next" />
            <input aria-label="User" readOnly value="ann" />
            <input aria-label="Password" type="password" />
          </>
        }
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expectFocus(screen.getByLabelText("Password"));
  });
});

describe("without fields", () => {
  test("is a message with no form", () => {
    show(
      <SignInScreen brand="Lookout" title="This device is not allowed" error="Asked at 15:42">
        Ask an administrator.
      </SignInScreen>,
    );
    expect(screen.queryByRole("button")).toBeNull();
    expect(document.querySelector("form")).toBeNull();
    expect(screen.getByText("Ask an administrator.")).toBeTruthy();
    expect(screen.getByText(/Asked at 15:42/)).toBeTruthy();
  });

  test("can still be tried again", async () => {
    const onSubmit = mock(async () => {});
    show(<SignInScreen brand="Lookout" title="No answer" action="Try again" onSubmit={onSubmit} />);
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  test("says what it waits for instead of showing a button", () => {
    show(<SignInScreen brand="Lookout" title="Lookout" waiting="Connecting" fields={field} />);
    expect(screen.getByRole("status").textContent).toBe("Connecting");
    expect(screen.queryByRole("button")).toBeNull();
    expect(document.title).toBe("Lookout");
  });
});

test("its markup needs no inline style, and static.css has every class in it", () => {
  const css = readFileSync(join(import.meta.dir, "../../../static.css"), "utf8");
  const html = renderToStaticMarkup(
    <SignInScreen
      brand="Lookout"
      title="Sign in"
      fields={field}
      error="No."
      notice="Read the code on the server."
      footer="Docs"
    >
      With your token.
    </SignInScreen>,
  );
  expect(html).not.toMatch(/ style=|<style|<script/);
  const classes = [...html.matchAll(/class="([^"]+)"/g)].flatMap(([, names = ""]) =>
    names.split(" "),
  );
  expect(classes).toContain("pg-sign-in-card");
  expect(classes.filter((name) => !css.includes(`.${name}`))).toEqual([]);
});
