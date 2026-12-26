import { describe, expect, mock, test } from "bun:test";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Button, Card } from "../../../index";
import { show } from "../../render";

describe("Card", () => {
  test("is a region named by its title, and passes data attributes on", () => {
    show(
      <Card title="Worker 1" headingLevel={2} busy data-kind="worker">
        text
      </Card>,
    );
    const card = screen.getByRole("region", { name: "Worker 1" });
    expect(card.getAttribute("aria-busy")).toBe("true");
    expect(card.getAttribute("data-kind")).toBe("worker");
    expect(screen.getByRole("heading", { level: 2 })).toBeTruthy();
  });

  test("a link card has one link in its title, and working buttons outside it", async () => {
    const onClick = mock();
    show(
      <Card title="Worker 2" href="/2" footer={<Button onClick={onClick}>Restart</Button>}>
        text
      </Card>,
    );
    const link = screen.getByRole("link", { name: "Worker 2" });
    expect(screen.getByRole("heading").contains(link)).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "Restart" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
