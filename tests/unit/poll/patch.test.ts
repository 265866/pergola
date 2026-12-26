import { expect, test } from "bun:test";
import { applyPatch, toPatch } from "../../../src/poll/patch";

const rows = (count: number) => Array.from({ length: count }, (_, id) => ({ id, up: true }));

test("one changed field is one step, and the other rows stay the same objects", () => {
  const before = { items: rows(500), total: 500 };
  const after = structuredClone(before);
  Object.assign(after.items[5] ?? {}, { up: false });
  const steps = toPatch(before, after);
  expect(steps).toEqual([{ op: "replace", path: "/items/5/up", value: false }]);
  const made = applyPatch(before, steps) as typeof before;
  expect(made).toEqual(after);
  expect(made.items[6]).toBe(before.items[6] as never);
  expect(before.items[5]?.up).toBe(true);
});

test("a row that came or went at either end is one step", () => {
  const all = rows(50);
  expect(toPatch(all.slice(1), all)).toEqual([{ op: "add", path: "/0", value: all[0] }]);
  expect(toPatch(all, all.slice(1))).toEqual([{ op: "remove", path: "/0" }]);
  expect(toPatch(all.slice(0, -1), all)).toHaveLength(1);
  expect(toPatch(all, all)).toEqual([]);
});

test("names with slashes and tildes, and the whole", () => {
  const [before, after] = [{ "a/b": { "~1": 1 } }, { "a/b": { "~1": 2 } }];
  const steps = toPatch(before, after);
  expect(steps[0]?.path).toBe("/a~1b/~01");
  expect(applyPatch(before, steps)).toEqual(after);
  expect(applyPatch({ a: 1 }, toPatch({ a: 1 }, [1]))).toEqual([1]);
});

test.each([
  { op: "replace", path: "/2", value: 1 },
  { op: "add", path: "/3", value: 1 },
  { op: "remove", path: "/a" },
  { op: "remove", path: "" },
  { op: "move", path: "/0", from: "/1" },
  { op: "add", path: "/0/__proto__", value: { bad: true } },
  { op: "add", path: "/0/__proto__/bad", value: true },
  { op: "replace", path: "amount", value: 1 },
  { op: "replace", path: "0", value: 1 },
  { op: "replace", path: "/", value: 1 },
  { op: "replace", path: "/01", value: 1 },
  { op: "replace", path: "/1e0", value: 1 },
  { op: "replace", path: "/+1", value: 1 },
  { op: "add", path: "/-", value: 1 },
  { op: "add", path: "/0/~2", value: 1 },
  { op: "add", path: "/0/a~", value: 1 },
  { op: "replace", path: "" },
  { op: "replace", path: "/1" },
  { op: "add", path: "/0/a" },
  { op: "replace", path: 1, value: 1 },
  { op: "replace", value: 1 },
  { path: "/1", value: 1 },
  null,
  "replace",
])("refuses a step that does not fit: %p", (step) => {
  expect(() => applyPatch([{}, 1], [step as never])).toThrow();
  expect("bad" in {}).toBe(false);
});

test.each([[null], [{}], [{ op: "replace", path: "", value: 1 }], ["[]"], [undefined]])(
  "refuses what is not a list of steps: %p",
  (steps) => {
    expect(() => applyPatch({ a: 1 }, steps as never)).toThrow();
  },
);

test("any two pieces of JSON, there and back", () => {
  let seed = 11;
  const random = (below: number) => {
    seed = (seed * 48271) % 2147483647;
    return seed % below;
  };
  const make = (depth: number): unknown => {
    const kind = random(depth > 3 ? 3 : 6);
    if (kind > 3) return Array.from({ length: random(6) }, () => make(depth + 1));
    if (kind === 3) {
      const names = ["a", "b/c", "~", "", "0", "constructor"];
      return Object.fromEntries(
        names.filter(() => random(2) === 0).map((name) => [name, make(depth + 1)]),
      );
    }
    return [null, random(3), `s${random(3)}`][kind];
  };
  for (let turn = 0; turn < 5000; turn += 1) {
    const [before, after] = [make(0), make(0)];
    const saved = JSON.stringify(before);
    const steps = JSON.parse(JSON.stringify(toPatch(before, after)));
    expect(applyPatch(before, steps)).toStrictEqual(after);
    expect(JSON.stringify(before)).toBe(saved);
  }
});
