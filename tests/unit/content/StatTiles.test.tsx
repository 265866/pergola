import { describe, expect, mock, test } from "bun:test";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Button, StatTile, StatTiles } from "../../../index";
import { show } from "../../render";

describe("StatTiles", () => {
  const value = (label: string) =>
    screen.getByText(label).closest(".pg-stat")?.querySelector("dd")?.textContent;

  test("an unknown value is a dash, and zero is zero", () => {
    show(
      <StatTiles>
        <StatTile label="Known" value={0} />
        <StatTile label="Unknown" value={null} unit="GB" />
        <StatTile label="Size" value="1.2" unit="GB" delta={{ text: "+12%" }} />
      </StatTiles>,
    );
    expect(value("Known")).toBe("0");
    expect(value("Unknown")).toBe("–");
    expect(value("Size")).toBe("1.2 GB +12%");
  });

  test("keeps the real label while loading", () => {
    show(
      <StatTiles>
        <StatTile label="Items" value={null} loading />
      </StatTiles>,
    );
    expect(screen.getByText("Items")).toBeTruthy();
    expect(screen.queryByText("–")).toBeNull();
  });

  test("a link tile is named by its label, and a button in it stays its own", async () => {
    const onClick = mock();
    show(
      <StatTiles>
        <StatTile
          label="Failing"
          value="1"
          href="/failing"
          note={<Button onClick={onClick}>Fix</Button>}
        />
      </StatTiles>,
    );
    const link = screen.getByRole("link", { name: "Failing" });
    expect(link.contains(screen.getByRole("button"))).toBe(false);
    await userEvent.click(screen.getByRole("button", { name: "Fix" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
