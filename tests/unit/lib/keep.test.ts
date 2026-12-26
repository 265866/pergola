import { expect, test } from "bun:test";
import { keep } from "../../../src/lib/keep";

const rows = (count: number) =>
  Array.from({ length: count }, (_, id) => ({ id, tags: ["a", `t${id}`], at: { x: id } }));

test("the same answer is the very same object", () => {
  const before = { items: rows(20), total: 20, none: null, nan: Number.NaN };
  expect(keep(before, structuredClone(before))).toBe(before);
});

test("one new row is one new object, and neither side is changed", () => {
  const before = { items: rows(5), total: 5 };
  const next = structuredClone(before);
  next.items[2] = { ...rows(5)[2], tags: ["b"] } as never;
  const [first, second] = [JSON.stringify(before), JSON.stringify(next)];
  const kept = keep(before, next);
  expect(kept).not.toBe(before);
  expect(kept).toEqual(next);
  expect(kept.items.map((row, index) => row === before.items[index])).toEqual([
    true,
    true,
    false,
    true,
    true,
  ]);
  expect(kept.items[2]?.at).toBe(before.items[2]?.at as never);
  expect([JSON.stringify(before), JSON.stringify(next)]).toEqual([first, second]);
});

test("rows that come and go at the start or the end leave the others alone", () => {
  const all = rows(6);
  const again = () => structuredClone(all);
  for (const [before, next] of [
    [all.slice(2), again()],
    [all, again().slice(2)],
    [all.slice(0, 4), again()],
    [all, again().slice(0, 4)],
  ] as const) {
    const kept = keep(before, next);
    expect(kept).toEqual(next);
    expect(kept.filter((row) => before.includes(row))).toHaveLength(4);
  }
});

test("differences that are easy to miss", () => {
  const sameAs = (before: unknown, next: unknown) => Object.is(keep(before, next), before);
  expect(sameAs({ a: undefined }, {})).toBe(false);
  expect(sameAs({}, { a: undefined })).toBe(false);
  expect(sameAs({ a: undefined }, { b: undefined })).toBe(false);
  expect(sameAs([undefined], [])).toBe(false);
  expect(sameAs([], [undefined])).toBe(false);
  expect(sameAs([], {})).toBe(false);
  expect(sameAs({}, [])).toBe(false);
  expect(sameAs(0, -0)).toBe(false);
  expect(sameAs([0], [-0])).toBe(false);
  expect(sameAs(null, {})).toBe(false);
  expect(sameAs("1", 1)).toBe(false);
  expect(sameAs([Number.NaN], [Number.NaN])).toBe(true);
  expect(sameAs(new Date(5), new Date(5))).toBe(true);
  expect(sameAs(new Date(5), new Date(6))).toBe(false);
  expect(sameAs(new Date(5), {})).toBe(false);
  expect(sameAs({}, new Date(5))).toBe(false);
});

test("whatever is not plain data is left as it came", () => {
  class Money {
    readonly cents: number;
    constructor(cents: number) {
      this.cents = cents;
    }
  }
  const map = new Map([["a", 1]]);
  for (const make of [() => new Money(1), () => new Map(map), () => new Set([1]), () => () => 1]) {
    const [before, next] = [make(), make()];
    expect(keep<unknown>(before, next)).toBe(next);
  }
  const odd = JSON.parse('{"__proto__": {"a": 1}, "b": 1}');
  expect(keep(JSON.parse('{"__proto__": {"a": 1}, "b": 2}'), odd)).toBe(odd);
});

test("what a comparison would not see makes a value new, and it is taken as it came", () => {
  const hidden = (value: number) => Object.defineProperty({ id: 1 }, "value", { value });
  const named = (value: number) => Object.assign([1], { value });
  const nested = (value: number) =>
    Object.assign(Object.create(null), { same: { deep: [1] }, value });
  const holed = (value: number) => {
    const list = [1];
    list.length = 2;
    return Object.assign(list, { value });
  };
  const getter = (value: number) => ({
    id: 1,
    get value() {
      return value;
    },
  });
  const marked = (value: number) => Object.assign([1], { [Symbol.for("value")]: value });
  const dated = (value: number) => Object.assign(new Date(5), { value });
  class Moment extends Date {}
  for (const make of [hidden, named, nested, holed, getter, marked, dated, () => new Moment(5)]) {
    for (const value of [5, 5.5]) {
      const [before, next] = [make(5), make(value)];
      expect(keep<unknown>(before, next)).toBe(next);
      expect(keep<unknown>([before], [next])).toEqual([next]);
      expect(keep<unknown[]>([before], [next])[0]).toBe(next);
      expect(keep<unknown>({ id: 1, value: 5 }, next)).toBe(next);
    }
  }
  // The same the other way round, so that a plain answer never gives back something odd.
  expect(keep<unknown>(hidden(5), { id: 1 })).toEqual({ id: 1 });
  const plain = { id: 1, value: 5 };
  expect(keep<unknown>(getter(5), plain)).toBe(plain);
});

test("data that holds itself ends, and is taken as new", () => {
  const loop = () => {
    const one: Record<string, unknown> = { name: "a" };
    one.self = one;
    one.others = [one, one, one];
    return one;
  };
  const next = loop();
  expect(keep(loop(), next).name).toBe("a");
});

test("agrees with a deep comparison on thousands of small changes", () => {
  let seed = 7;
  const random = (below: number) => {
    seed = (seed * 48271) % 2147483647;
    return seed % below;
  };
  const make = (depth: number): unknown => {
    const kind = random(depth > 2 ? 4 : 6);
    if (kind === 4) return Array.from({ length: random(4) }, () => make(depth + 1));
    if (kind === 5) {
      return Object.fromEntries(
        Array.from({ length: random(4) }, () => [`k${random(4)}`, make(depth + 1)]),
      );
    }
    return [null, random(3), `s${random(3)}`, random(2) === 1][kind];
  };
  let equal = 0;
  for (let turn = 0; turn < 5000; turn += 1) {
    const [before, next] = [make(0), make(0)];
    const kept = keep(before, next);
    expect(kept).toStrictEqual(next);
    expect(kept === before).toBe(Bun.deepEquals(before, next, true));
    if (kept === before) equal += 1;
  }
  expect(equal).toBeGreaterThan(100);
});

test("what the comparison cannot see counts as new", () => {
  const amount = Symbol("amount");
  const before = { id: 1, [amount]: 1 };
  expect(keep<unknown>(before, { id: 1, [amount]: 10 })).toEqual({ id: 1, [amount]: 10 });
  const bare = Object.assign(Object.create(null), { a: 1 });
  expect(keep<unknown>({ a: 1 }, bare)).toBe(bare);
  expect(keep<unknown>(bare, { a: 1 })).not.toBe(bare);
  const filled = [1, undefined, 3];
  const hole: unknown[] = [1];
  hole[2] = 3;
  expect(keep<unknown>(hole, filled)).toBe(filled);
  expect(keep<unknown>(filled, hole)).toBe(hole);
});
