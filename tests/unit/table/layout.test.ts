import { describe, expect, test } from "bun:test";
import { columnTracks, placeOnCard, titleSpans } from "../../../src/table/layout";

describe("the lines of a card", () => {
  const lines = (columns: Parameters<typeof placeOnCard>[0]) =>
    placeOnCard(columns).map(({ line, side }) => `${line} ${side}`);

  test("skip the ones nobody uses", () => {
    expect(lines([{ card: { line: 1 } }, { card: { line: 5 } }, { card: { line: 3 } }])).toEqual([
      "1 full",
      "3 full",
      "2 full",
    ]);
  });

  test("share a line only at its two ends", () => {
    expect(
      lines([{ card: { line: 1 } }, { card: { line: 1, side: "end" } }, { card: { line: 1 } }]),
    ).toEqual(["1 start", "1 end", "2 full"]);
  });

  test("give a column without a place a labelled line after the rest", () => {
    const [first, plain, placed, left] = placeOnCard([
      {},
      {},
      { card: { line: 2 } },
      { card: false },
    ]);
    expect(first).toEqual({ line: 1, side: "full", labelled: false });
    expect(placed).toEqual({ line: 2, side: "full", labelled: false });
    expect(plain).toEqual({ line: 3, side: "full", labelled: true });
    expect(left?.line).toBe("none");
  });

  test("always keep the first column, which names the row and holds its link", () => {
    expect(lines([{ card: false }])).toEqual(["1 full"]);
  });
});

describe("the columns", () => {
  test("leave by priority, and the title of a group covers what is left", () => {
    const columns = [{}, { width: "90px", priority: 4 }, { priority: 2 }] as const;
    const tracks = columnTracks(columns, false);
    expect(tracks["--pg-table-columns-4"]).toBe(
      "minmax(72px, 1fr) minmax(0, 90px) minmax(72px, 1fr)",
    );
    expect(tracks["--pg-table-columns-1"]).toBe("minmax(72px, 1fr)");
    expect(titleSpans(columns, 2)).toMatchObject({
      "--pg-table-span-4": 2,
      "--pg-table-span-3": 1,
      "--pg-table-span-1": 1,
    });
  });

  test("fill the row even when each has a width", () => {
    expect(columnTracks([{ width: "40%" }, { width: "90px" }], false)["--pg-table-columns-4"]).toBe(
      "minmax(72px, 1fr) minmax(0, 90px)",
    );
  });

  test("never leave one without room that takes a share, however wide the others are", () => {
    expect(
      columnTracks([{ width: "1.4fr" }, { width: "900px" }], false)["--pg-table-columns-4"],
    ).toBe("minmax(72px, 1.4fr) minmax(0, 900px)");
  });
});
