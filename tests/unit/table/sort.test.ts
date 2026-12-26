import { describe, expect, test } from "bun:test";
import { type SortValue, sortRows, type TableColumn, type TableSort } from "../../../index";

interface One {
  id: number;
  value: SortValue;
}
const columns: readonly TableColumn<One>[] = [
  { id: "value", header: "Value", cell: ({ id }) => id, sortValue: ({ value }) => value },
  { id: "plain", header: "Plain", cell: ({ id }) => id },
];
const order = (values: readonly SortValue[], direction: TableSort["direction"]) =>
  sortRows(
    values.map((value, id) => ({ id, value })),
    columns,
    { column: "value", direction },
  ).map(({ value }) => value);

describe("sortRows", () => {
  test("puts every kind of blank last, both ways, in the order they came", () => {
    const never = new Date("no");
    const values = [null, 2, "", Number.NaN, 1, undefined, never];
    const blanks = [null, "", Number.NaN, undefined, never].map(String);
    expect(order(values, "asc").map(String)).toEqual(["1", "2", ...blanks]);
    expect(order(values, "desc").map(String)).toEqual(["2", "1", ...blanks]);
  });

  test("zero and false are values, not blanks", () => {
    expect(order([null, 3, 0], "asc")).toEqual([0, 3, null]);
    expect(order([undefined, true, false], "desc")).toEqual([true, false, undefined]);
  });

  test("equal rows keep their order both ways", () => {
    const rows = [1, 0, 1, 0].map((value, id) => ({ id, value }));
    const ids = (direction: TableSort["direction"]) =>
      sortRows(rows, columns, { column: "value", direction }).map(({ id }) => id);
    expect(ids("asc")).toEqual([1, 3, 0, 2]);
    expect(ids("desc")).toEqual([0, 2, 1, 3]);
  });

  test("text ignores case and accents", () => {
    expect(order(["zebra", "Émile", "apple", "Zoo", "eve"], "asc")).toEqual([
      "apple",
      "Émile",
      "eve",
      "zebra",
      "Zoo",
    ]);
  });

  test("a number inside text counts as a number", () => {
    const sorted = ["disk-1", "disk-02", "disk-2", "disk-9", "disk-10", "v1.9.0", "v1.10.0"];
    expect(order(sorted.toReversed(), "asc")).toEqual(sorted);
    const long = `n${"9".repeat(30)}`;
    expect(order([long, "n10"], "asc")).toEqual(["n10", long]);
  });

  test("dates, big integers and numbers", () => {
    const [early, late] = [new Date(1), new Date(2)];
    expect(order([late, early], "asc")).toEqual([early, late]);
    expect(order([10n ** 30n, 5, 7n], "desc")).toEqual([10n ** 30n, 7n, 5]);
  });

  test("leaves rows alone without a sort, or for a column it cannot read", () => {
    const rows = [{ id: 1, value: 2 }];
    expect(sortRows(rows, columns, null)).toBe(rows);
    expect(sortRows(rows, columns, { column: "plain", direction: "asc" })).toBe(rows);
    expect(sortRows(rows, columns, { column: "gone", direction: "asc" })).toBe(rows);
  });

  test("never changes the list it is given", () => {
    const rows = Object.freeze([2, 1].map((value, id) => ({ id, value })));
    expect(sortRows(rows, columns, { column: "value", direction: "asc" })).not.toBe(rows);
    expect(rows.map(({ value }) => value)).toEqual([2, 1]);
  });
});
