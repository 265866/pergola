import { describe, expect, mock, test } from "bun:test";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { type TabItem, Tabs } from "../../../index";
import { expectFocus, show } from "../../render";

const WHY = "There is only one copy.";

describe("with addresses", () => {
  const tabs: TabItem[] = [
    { id: "code", label: "Code", href: "/code" },
    { id: "copies", label: "Copies", href: "/copies", count: 42 },
    { id: "compare", label: "Compare", href: "/compare", disabledReason: WHY },
    { id: "notes", label: "Notes", href: "/notes", dirty: true },
  ];

  test("is navigation with one current link, and has no tab roles", () => {
    show(<Tabs label="Item pages" current="copies" tabs={tabs} />);
    const nav = within(screen.getByRole("navigation", { name: "Item pages" }));
    expect(nav.queryByRole("tab")).toBeNull();
    expect(nav.queryByRole("tablist")).toBeNull();
    const links = nav.getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["/code", "/copies", "/notes"]);
    expect(links.filter((link) => link.hasAttribute("aria-current"))).toEqual([
      nav.getByRole("link", { name: "Copies 42" }),
    ]);
    expect(nav.getByRole("link", { name: "Notes not saved" })).toBeTruthy();
  });

  test("asks the app's link to keep the scroll position", () => {
    const asked: unknown[] = [];
    show(<Tabs label="Item pages" current="code" tabs={tabs} />, {
      link: ({ scroll, ...rest }) => {
        asked.push(scroll);
        return <a {...rest}>{rest.children}</a>;
      },
    });
    expect(new Set(asked)).toEqual(new Set(["keep"]));
  });

  test("Tab moves through them, and a blocked one says why", async () => {
    show(<Tabs label="Item pages" current="code" tabs={tabs} />);
    await userEvent.tab();
    expectFocus(screen.getByRole("link", { name: "Code" }));
    await userEvent.tab();
    await userEvent.tab();
    const blocked = screen.getByRole("button", { name: `Compare ${WHY}` });
    expectFocus(blocked);
    expect(blocked.getAttribute("aria-disabled")).toBe("true");
    expect(document.querySelector(".pg-tabs-reason")?.textContent).toBe(WHY);
    await userEvent.tab();
    expect(document.querySelector(".pg-tabs-reason")).toBeNull();
  });
});

describe("without addresses", () => {
  const tabs: TabItem[] = [
    { id: "body", label: "Body" },
    { id: "headers", label: "Headers", count: 14 },
    { id: "timing", label: "Timing", disabledReason: WHY },
    { id: "notes", label: "Notes" },
  ];
  const onChange = mock();

  function Panels({ start = "body" }: { start?: string }) {
    const [current, setCurrent] = useState(start);
    return (
      <Tabs
        label="Request"
        current={current}
        tabs={tabs}
        onChange={(id) => {
          onChange(id);
          setCurrent(id);
        }}
      >
        the {current} panel
      </Tabs>
    );
  }
  const tab = (name: string) => screen.getByRole("tab", { name });

  test("is a tab list with the current panel only", async () => {
    show(<Panels />);
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(screen.getByRole("tablist", { name: "Request" })).toBeTruthy();
    expect(screen.getAllByRole("tabpanel")).toHaveLength(1);
    const panel = screen.getByRole("tabpanel", { name: "Body" });
    expect(tab("Body").getAttribute("aria-controls")).toBe(panel.id);
    await userEvent.click(tab("Headers 14"));
    expect(screen.getByRole("tabpanel", { name: "Headers 14" }).textContent).toBe(
      "the headers panel",
    );
  });

  test("is one stop of the Tab key, and arrows, Home and End choose", async () => {
    show(<Panels />);
    await userEvent.tab();
    expectFocus(tab("Body"));
    await userEvent.keyboard("{ArrowRight}");
    expectFocus(tab("Headers 14"));
    expect(tab("Headers 14").getAttribute("aria-selected")).toBe("true");
    await userEvent.keyboard("{End}");
    expect(tab("Notes").getAttribute("aria-selected")).toBe("true");
    await userEvent.keyboard("{ArrowRight}");
    expect(tab("Body").getAttribute("aria-selected")).toBe("true");
    await userEvent.keyboard("{ArrowLeft}{Home}");
    expectFocus(tab("Body"));
    await userEvent.tab();
    expectFocus(screen.getByRole("tabpanel"));
  });

  test("arrows reach a blocked tab without choosing it", async () => {
    onChange.mockClear();
    show(<Panels start="headers" />);
    await userEvent.tab();
    await userEvent.keyboard("{ArrowRight}");
    expectFocus(tab(`Timing ${WHY}`));
    expect(onChange).not.toHaveBeenCalled();
    expect(tab("Headers 14").getAttribute("aria-selected")).toBe("true");
    await userEvent.click(tab(`Timing ${WHY}`));
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.keyboard("{ArrowRight}");
    expect(onChange.mock.calls).toEqual([["notes"]]);
  });

  test("can be reached when the current tab is not in the list", async () => {
    show(<Panels start="gone" />);
    await userEvent.tab();
    expectFocus(tab("Body"));
    expect(document.querySelector('[aria-selected="true"]')).toBeNull();
  });
});
