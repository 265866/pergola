import { expect, test } from "bun:test";
import { identify, textByModule } from "./sourcemap";
import { judge, rankSum, toRows } from "./stats";
import { about, exact } from "./types";

const rows = (values: number[], make = about) =>
  toRows(values.map((value) => ({ time: make(value, "ms") })))[0];

test("the rank-sum test gives the exact chance", () => {
  // Five against five with no overlap: 2 of the 252 orders.
  expect(rankSum([1, 2, 3, 4, 5], [6, 7, 8, 9, 10])).toBeCloseTo(2 / 252, 10);
  expect(rankSum([1, 2, 3], [4, 5, 6])).toBeCloseTo(2 / 20, 10);
  expect(rankSum([1, 2, 3], [1, 2, 3])).toBe(1);
});

test("a gap is judged against both ranges", () => {
  expect(judge(rows([10, 11, 12, 11, 10]), rows([20, 21, 22, 21, 20]))).toBe("more");
  expect(judge(rows([20, 21, 22, 21, 20]), rows([10, 11, 12, 11, 10]))).toBe("less");
  expect(judge(rows([10, 14, 12, 11, 13]), rows([11, 15, 13, 12, 14]))).toBe(
    "no measurable difference",
  );
});

test("a time that hardly moved is no news, however steady it is", () => {
  const before = rows([17, 17, 17, 17, 17]);
  expect(judge(before, rows([17.2, 17.2, 17.2, 17.2, 17.2]))).toBe("no measurable difference");
  expect(judge(before, rows([18, 18, 18, 18, 18]))).toBe("more");
});

test("one outlier leaves the choice to the ranks", () => {
  const before = rows([10, 11, 10, 11, 60]);
  expect(judge(before, rows([30, 31, 32, 30, 31]))).toBe("no measurable difference");
  expect(judge(before, rows([70, 71, 72, 70, 71]))).toBe("more");
});

test("few runs are a ballpark, and a count that moves is not a result", () => {
  expect(judge(rows([1, 1]), rows([9, 9]))).toBe("ballpark only");
  expect(judge(rows([5, 5], exact), rows([4, 4], exact))).toBe("less");
  expect(judge(rows([5, 5], exact), rows([5, 5], exact))).toBe("same");
  expect(judge(rows([5, 6], exact), rows([4, 4], exact))).toBe("inconclusive: does not repeat");
  expect(judge(undefined, rows([4, 4], exact))).toBe("inconclusive: only one side has it");
});

test("every byte of a bundle belongs to one module", async () => {
  const result = await Bun.build({
    entrypoints: ["/apps/a.ts"],
    files: {
      "/apps/a.ts": `import { b } from "../node_modules/pergola/src/b.ts"; console.log(b, "a");`,
      "/node_modules/pergola/src/b.ts": `export const b = Date.now();\nexport const unused = 1;`,
    },
    minify: true,
    sourcemap: "external",
  });
  const code = (await result.outputs[0]?.text()) ?? "";
  const map = JSON.parse((await result.outputs[1]?.text()) ?? "");
  const parts = textByModule(code, map);
  expect([...parts.values()].join("").length).toBe(code.length);
  expect([...parts.keys()].map((path) => identify(path).module)).toContain("src/b");
});
