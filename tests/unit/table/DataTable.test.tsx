import { describe, expect, mock, test } from "bun:test";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactElement, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  Button,
  DataTable,
  type DataTableProps,
  type LinkProps,
  type TableColumn,
  type TableGroup,
  type TableSort,
} from "../../../index";
import { expectFocus, show } from "../../render";

interface Item {
  id: string;
  size: number | null;
}
const ITEMS: readonly Item[] = [
  { id: "beta", size: 2 },
  { id: "alpha", size: null },
  { id: "gamma", size: 9 },
];
const columns: readonly TableColumn<Item>[] = [
  { id: "id", header: "Item", cell: ({ id }) => id, sort: "asc", sortValue: ({ id }) => id },
  {
    id: "size",
    header: <b>MB</b>,
    name: "Size",
    cell: ({ size }) => size,
    kind: "number",
    sort: "desc",
    sortValue: ({ size }) => size,
  },
  { id: "note", header: "", name: "Actions", cell: ({ id }) => <Button>Open {id}</Button> },
];
const base: DataTableProps<Item> = { label: "Items", columns, rows: ITEMS, rowKey: ({ id }) => id };
const names = () => screen.getAllByRole("rowheader").map((cell) => cell.textContent);
const table = (props: Partial<DataTableProps<Item>> = {}): ReactElement => (
  <DataTable {...base} {...props} />
);

describe("DataTable", () => {
  test("is a named table whose first column names each row", () => {
    show(table());
    const found = screen.getByRole("table", { name: "Items" });
    expect(within(found).getAllByRole("row")).toHaveLength(4);
    expect(names()).toEqual(["beta", "alpha", "gamma"]);
    const heads = within(found).getAllByRole("columnheader");
    expect(heads.map((head) => head.getAttribute("aria-label"))).toEqual([
      "Item",
      "Size",
      "Actions",
    ]);
  });

  test("what is before and under a cell is not in the row's link, nor drawn when empty", () => {
    const [first, ...rest] = columns as [TableColumn<Item>, ...TableColumn<Item>[]];
    const noted: TableColumn<Item> = {
      ...first,
      before: ({ size }) => (size === null ? null : <i>kind</i>),
      under: ({ size }) => (size === 9 ? "Taken down" : null),
    };
    const rowState = ({ id }: Item) => ({ href: `/${id}` });
    show(table({ columns: [noted, ...rest], rowState }));
    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual(["beta", "alpha", "gamma"]);
    expect(names()).toEqual(["kindbeta", "alpha", "kindgammaTaken down"]);
    expect(links[1]?.closest("tr")?.querySelector(".pg-table-before, .pg-table-under")).toBeFalsy();
  });

  test("a note or an icon that comes and goes takes no focus and no typed text", async () => {
    interface Noted extends Item {
      note?: string;
    }
    const noted: readonly TableColumn<Noted>[] = [
      { id: "id", header: "Item", cell: ({ id }) => id, under: ({ note }) => note },
      {
        id: "size",
        header: "Size",
        cell: ({ id }) => <input aria-label={`Size of ${id}`} defaultValue="1" />,
        before: ({ note }) => note && <i>*</i>,
      },
    ];
    const draw = (note?: string) => (
      <DataTable
        label="Items"
        columns={noted}
        rows={[{ id: "beta", size: 2, ...(note ? { note } : {}) }]}
        rowKey={({ id }) => id}
        rowState={() => ({ href: "/beta" })}
      />
    );
    const view = show(draw());
    const link = screen.getByRole("link");
    const field = screen.getByRole<HTMLInputElement>("textbox");
    for (const note of ["Taken down", undefined, "Taken down"]) {
      link.focus();
      view.rerender(draw(note));
      expectFocus(link);
      await userEvent.type(field, "x");
      field.setSelectionRange(1, 2);
      const { value } = field;
      view.rerender(draw(note ? undefined : "Another"));
      expectFocus(field);
      expect([field.value, field.selectionStart, field.selectionEnd]).toEqual([value, 1, 2]);
    }
    expect(field.value).toBe("1xxx");
  });

  test("writes its roles out, because the styles change how it is displayed", () => {
    const html = renderToStaticMarkup(table({ rowState: () => ({ below: "why" }) }));
    for (const [, tag, rest] of html.matchAll(/<(table|thead|tbody|tr|th|td)\b([^>]*)/g)) {
      expect({ tag, role: rest?.includes('role="') }).toEqual({ tag, role: true });
    }
  });

  test("placeholders stay the same elements while it waits, and follow what they are made of", () => {
    const waiting = { rows: [], loading: true, loadingRows: 2 };
    const view = show(table(waiting));
    const rows = () => [...view.container.querySelectorAll("tbody tr")];
    const [first] = rows();
    view.rerender(table(waiting));
    expect(rows()).toHaveLength(2);
    expect(rows()[0] === first).toBe(true);
    view.rerender(table({ ...waiting, loadingRows: 4 }));
    expect(rows()).toHaveLength(4);
    view.rerender(table({ ...waiting, columns: columns.slice(0, 2) }));
    expect(rows()[0]?.children).toHaveLength(2);
    view.rerender(table());
    expect(names()).toEqual(["beta", "alpha", "gamma"]);
    expect(view.container.querySelector(".pg-skeleton")).toBeNull();
  });

  test("the first click sorts the column's own way, and the next turns it around", async () => {
    const onSortChange = mock((_: TableSort) => {});
    const view = show(table({ onSortChange }));
    const head = () => screen.getByRole("columnheader", { name: "Size" });
    expect(head().hasAttribute("aria-sort")).toBe(false);
    await userEvent.click(within(head()).getByRole("button"));
    expect(onSortChange).toHaveBeenLastCalledWith({ column: "size", direction: "desc" });
    view.rerender(table({ onSortChange, sort: { column: "size", direction: "desc" } }));
    expect(head().getAttribute("aria-sort")).toBe("descending");
    expect(names()).toEqual(["gamma", "beta", "alpha"]);
    await userEvent.click(within(head()).getByRole("button"));
    expect(onSortChange).toHaveBeenLastCalledWith({ column: "size", direction: "asc" });
  });

  test("rows sorted elsewhere stay as they came", () => {
    show(table({ presorted: true, sort: { column: "size", direction: "asc" } }));
    expect(names()).toEqual(["beta", "alpha", "gamma"]);
  });

  test("sorts can be links, which stay where the reader is", () => {
    const Router = ({ scroll, ...rest }: LinkProps) => <a data-scroll={scroll} {...rest} />;
    show(table({ sortHref: ({ column, direction }) => `?by=${column}.${direction}` }), {
      link: Router,
    });
    const link = within(screen.getByRole("columnheader", { name: "Size" })).getByRole("link");
    expect(link.getAttribute("href")).toBe("?by=size.desc");
    expect(link.getAttribute("data-scroll")).toBe("keep");
  });

  test("without a way to sort, a header is only text", () => {
    show(table({ sort: { column: "id", direction: "asc" } }));
    const head = screen.getByRole("columnheader", { name: "Item" });
    expect(within(head).queryByRole("button")).toBeNull();
    expect(head.getAttribute("aria-sort")).toBe("ascending");
  });

  test("a row link is one real link, in the row's name, and buttons stay outside it", () => {
    show(table({ rowState: ({ id }) => ({ href: `/items/${id}`, selected: id === "beta" }) }));
    const link = screen.getByRole("link", { name: "beta" });
    expect(link.getAttribute("href")).toBe("/items/beta");
    expect(link.getAttribute("aria-current")).toBe("true");
    expect(link.closest("[role=rowheader]")).toBeTruthy();
    expect(screen.getAllByRole("link")).toHaveLength(3);
    expect(screen.getByRole("button", { name: "Open beta" }).closest("a")).toBeNull();
  });

  test("a chosen row without a link still says so", () => {
    show(table({ rowState: ({ id }) => ({ selected: id === "beta" }) }));
    expect(screen.getByRole("row", { current: true }).textContent).toContain("beta");
  });

  test("groups have a line, a count, values under the columns, and what an empty one says", () => {
    const groups: TableGroup<Item>[] = [
      { id: "a", title: "Repositories", count: 2, rows: ITEMS.slice(0, 2), cells: { size: "11" } },
      { id: "b", title: "Models", count: 0, rows: [], empty: "No models yet", footer: "More" },
    ];
    show(table({ rows: undefined, groups, sort: { column: "id", direction: "asc" } }));
    expect(names()).toEqual(["Repositories2", "alpha", "beta", "Models0"]);
    const line = screen.getByText("Repositories").closest("tr") as HTMLElement;
    expect(within(line).getByRole("cell", { name: "11" })).toBeTruthy();
    expect(screen.getByText("No models yet")).toBeTruthy();
    expect(screen.getByText("More")).toBeTruthy();
  });

  test("a group folds, and the app keeps the state", async () => {
    const onOpenChange = mock((_: boolean) => {});
    const group = { id: "a", title: "Models", rows: ITEMS, onOpenChange };
    const view = show(table({ rows: undefined, groups: [group] }));
    await userEvent.click(screen.getByRole("button", { name: "Models", expanded: true }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    view.rerender(table({ rows: undefined, groups: [{ ...group, open: false }] }));
    expect(screen.getByRole("button", { name: "Models", expanded: false })).toBeTruthy();
    expect(names()).toEqual(["Models"]);
  });

  test("half-typed text and focus survive new data, a sort and a move to another group", async () => {
    const editable = columns.with(1, {
      id: "words",
      header: "Note",
      cell: ({ id }) => <input aria-label={`Note for ${id}`} />,
    });
    const props = { columns: editable, rows: undefined };
    const fresh = () => ITEMS.map((item) => ({ ...item }));
    const view = show(
      table({
        ...props,
        groups: [
          { id: "a", title: "A", rows: fresh() },
          { id: "b", title: "B", rows: [] },
        ],
      }),
    );
    const field = screen.getByLabelText<HTMLInputElement>("Note for beta");
    await userEvent.type(field, "half a tho");
    const [beta, ...rest] = fresh();
    view.rerender(
      table({
        ...props,
        sort: { column: "id", direction: "desc" },
        groups: [
          { id: "a", title: "A", rows: rest },
          { id: "b", title: "B", rows: beta ? [beta] : [] },
        ],
      }),
    );
    expect(names()).toEqual(["A", "gamma", "alpha", "B", "beta"]);
    expect(screen.getByLabelText<HTMLInputElement>("Note for beta") === field).toBe(true);
    expect(field.value).toBe("half a tho");
    expectFocus(field);
  });

  test("draws only the rows that changed, whatever the page around it does", () => {
    const drawn: string[] = [];
    const counted = [
      {
        ...columns[0],
        id: "id",
        header: "Item",
        cell: ({ id }: Item) => {
          drawn.push(id);
          return id;
        },
      },
    ];
    const at = (rows: readonly Item[], chosen: string) =>
      table({ columns: counted, rows, rowState: ({ id }) => ({ selected: id === chosen }) });
    const view = show(at(ITEMS, "beta"));
    drawn.length = 0;
    view.rerender(at([...ITEMS], "beta"));
    expect(drawn).toEqual([]);
    // Rows that were read again and say the same.
    view.rerender(at(structuredClone(ITEMS), "beta"));
    expect(drawn).toEqual([]);
    view.rerender(at(ITEMS, "gamma"));
    expect(drawn).toEqual(["beta", "gamma"]);
    drawn.length = 0;
    view.rerender(at(ITEMS.with(1, { id: "alpha", size: 4 }), "gamma"));
    expect(drawn).toEqual(["alpha"]);
  });

  test("removing a row moves focus to Undo, and Undo gives it back to the row", async () => {
    function Removable() {
      const [gone, setGone] = useState<string | null>(null);
      return table({
        columns: columns.with(2, {
          id: "remove",
          header: "",
          name: "Actions",
          cell: ({ id }) => <Button onClick={() => setGone(id)}>Remove {id}</Button>,
        }),
        rowState: ({ id }) => ({
          href: `/items/${id}`,
          removed: gone === id ? { text: `Removed ${id}`, onUndo: () => setGone(null) } : undefined,
        }),
      });
    }
    show(<Removable />);
    await userEvent.click(screen.getByRole("button", { name: "Remove beta" }));
    const undo = screen.getByRole("button", { name: "Undo", description: "Removed beta" });
    expectFocus(undo);
    expect(screen.queryByRole("link", { name: "beta" })).toBeNull();
    await userEvent.click(undo);
    expectFocus(screen.getByRole("link", { name: "beta" }));
  });

  test("an editor takes the cells' place, and focus unless the app puts it somewhere", async () => {
    function Editable() {
      const [open, setOpen] = useState(false);
      return table({
        rows: ITEMS.slice(0, 1),
        columns: columns.with(2, {
          id: "edit",
          header: "Edit",
          cell: () => <Button onClick={() => setOpen(true)}>Edit</Button>,
        }),
        rowState: () => ({
          editor: open ? (
            <>
              <input aria-label="Name" />
              <Button onClick={() => setOpen(false)}>Done</Button>
            </>
          ) : undefined,
        }),
      });
    }
    show(<Editable />);
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    expectFocus(screen.getByLabelText("Name"));
    await userEvent.click(screen.getByRole("button", { name: "Done" }));
    expectFocus(screen.getByRole("button", { name: "Edit" }));
  });

  test("a row that changes while focus is elsewhere takes nothing", () => {
    const view = show(
      <>
        <input aria-label="Search" />
        {table()}
      </>,
    );
    screen.getByLabelText("Search").focus();
    view.rerender(
      <>
        <input aria-label="Search" />
        {table({ rowState: () => ({ removed: { text: "Removed", onUndo: () => {} } }) })}
      </>,
    );
    expectFocus(screen.getByLabelText("Search"));
  });

  test("the first load keeps the header, hides the placeholders and says it is loading", () => {
    show(table({ rows: [], loading: true, loadingRows: 3 }));
    expect(screen.getAllByRole("columnheader")).toHaveLength(3);
    expect(document.querySelectorAll('tr[aria-hidden="true"]')).toHaveLength(3);
    expect(screen.getByText("Loading")).toBeTruthy();
    expect(screen.queryAllByRole("rowheader")).toHaveLength(0);
  });

  test("a refresh, a failure and stale data keep the rows", () => {
    const view = show(table({ loading: true }));
    expect(names()).toHaveLength(3);
    view.rerender(table({ error: "no answer", onRetry: () => {} }));
    expect(names()).toHaveLength(3);
    view.rerender(table({ stale: true }));
    expect(names()).toHaveLength(3);
    expect(screen.getByText("Stale")).toBeTruthy();
  });

  test("words given for an empty table replace the usual ones", () => {
    const view = show(table({ rows: [], empty: <p>Add your first item</p> }));
    expect(screen.getByText("Add your first item")).toBeTruthy();
    view.rerender(table({ rows: [], filtered: true, noMatch: <p>Nothing called that</p> }));
    expect(screen.getByText("Nothing called that")).toBeTruthy();
    expect(screen.queryByText("Add your first item")).toBeNull();
  });

  test("plain text that may be cut has a tooltip, and text that wraps does not", () => {
    show(table({ columns: [{ id: "id", header: "Item", cell: ({ id }) => id }] }));
    expect(screen.getByRole("rowheader", { name: "beta" }).getAttribute("title")).toBe("beta");
  });

  test("hides what the provider hides, in cells, tooltips, names and notes", () => {
    show(
      table({
        label: "Items of a@b.c",
        rows: [{ id: "a@b.c", size: 1 }],
        columns: columns.slice(0, 2),
        rowState: () => ({ below: "a@b.c refused it" }),
      }),
      { formatText: (value) => value.replaceAll("a@b.c", "hidden") },
    );
    expect(document.body.innerHTML).not.toContain("a@b.c");
  });
});

test("a row that is only a number is drawn again when its sign changes", () => {
  const columns: readonly TableColumn<number>[] = [
    { id: "sign", header: "Sign", cell: (row) => (Object.is(row, -0) ? "minus" : "plus") },
  ];
  const table = (row: number) => (
    <DataTable label="Signs" columns={columns} rows={[row]} rowKey={() => "one"} />
  );
  const view = show(table(0));
  expect(view.container.querySelector("tbody")?.textContent).toBe("plus");
  view.rerender(table(-0));
  expect(view.container.querySelector("tbody")?.textContent).toBe("minus");
});

test("half-typed text stays when the table starts to scroll sideways, and back", () => {
  const columns: readonly TableColumn<string>[] = [
    { id: "note", header: "Note", cell: (row) => <input aria-label={row} defaultValue={row} /> },
  ];
  const table = (cardsBelow: 560 | false) => (
    <DataTable
      label="Notes"
      columns={columns}
      rows={["a", "b"]}
      rowKey={(row) => row}
      cardsBelow={cardsBelow}
    />
  );
  const view = show(table(560));
  const input = screen.getByRole<HTMLInputElement>("textbox", { name: "b" });
  input.focus();
  input.value = "draft";
  for (const cards of [false, 560] as const) {
    view.rerender(table(cards));
    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "b" }).value).toBe("draft");
    expectFocus(input);
  }
});
