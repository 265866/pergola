import { describe, expect, mock, test } from "bun:test";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  Badge,
  Button,
  Card,
  KeyValue,
  KeyValueRow,
  List,
  ListRow,
  MetaRow,
  Meter,
  Progress,
  StatTile,
  StatTiles,
} from "../../../index";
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

describe("KeyValue", () => {
  const shown = (label: string) =>
    screen.getByText(label, { selector: "dt" }).nextElementSibling?.textContent;

  test("shows a dash only when there is no value", () => {
    show(
      <KeyValue>
        <KeyValueRow label="none" />
        <KeyValueRow label="null">{null}</KeyValueRow>
        <KeyValueRow label="empty">{""}</KeyValueRow>
        <KeyValueRow label="zero">{0}</KeyValueRow>
        <KeyValueRow label="false">{false}</KeyValueRow>
        {null}
      </KeyValue>,
    );
    expect(["none", "null", "empty", "zero", "false"].map(shown)).toEqual([
      "–",
      "–",
      "–",
      "0",
      "false",
    ]);
  });

  test("is a real list of terms, with the action beside the value", () => {
    const { container } = show(
      <KeyValue label="Item">
        <KeyValueRow label="Id" mono action={<Button>Copy</Button>}>
          it_01
        </KeyValueRow>
      </KeyValue>,
    );
    expect(container.querySelector("dl > div > dt")?.textContent).toBe("Id");
    expect(container.querySelector("dl > div > dd")?.textContent).toBe("it_01Copy");
  });
});

describe("MetaRow", () => {
  test("skips what is empty and keeps the rest as it is", () => {
    const { container } = show(
      <MetaRow>
        Repository
        {null}
        {false}
        {""}
        <a href="/owner">example</a>
      </MetaRow>,
    );
    expect(container.querySelectorAll(".pg-meta-item")).toHaveLength(2);
    expect(screen.getByRole("link", { name: "example" })).toBeTruthy();
  });
});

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
