import { describe, expect, mock, test } from "bun:test";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Badge, Button, List, ListRow } from "../../../index";
import { show } from "../../render";

describe("ListRow", () => {
  test("a link row is named by its title, and its buttons are outside the link", async () => {
    const onClick = mock();
    show(
      <List label="Files">
        <ListRow
          title="example/tools"
          tags={<Badge>latest</Badge>}
          detail="Repository"
          end="29 MB"
          href="/tools"
          actions={<Button onClick={onClick}>Remove</Button>}
        />
      </List>,
    );
    const list = screen.getByRole("list", { name: "Files" });
    const link = within(list).getByRole("link", { name: "example/tools" });
    expect(link.contains(screen.getByRole("button"))).toBe(false);
    await userEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  test("opens by itself, or as the app says", async () => {
    const onOpenChange = mock();
    const view = show(
      <List>
        <ListRow title="Details" more={<p>inside</p>} />
      </List>,
    );
    const toggle = () => screen.getByRole("button", { name: "Details" });
    expect(toggle().getAttribute("aria-expanded")).toBe("false");
    await userEvent.click(toggle());
    expect(screen.getByText("inside")).toBeTruthy();
    view.rerender(
      <List>
        <ListRow title="Details" more={<p>inside</p>} open={false} onOpenChange={onOpenChange} />
      </List>,
    );
    await userEvent.click(toggle());
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(screen.queryByText("inside")).toBeNull();
  });

  test("marks the chosen row, and shows a zero at the end", () => {
    show(
      <List>
        <ListRow title="one" href="/one" selected />
        <ListRow title="two" end={0} />
      </List>,
    );
    expect(screen.getByRole("link", { current: true }).textContent).toBe("one");
    expect(screen.getByText("0")).toBeTruthy();
  });
});
