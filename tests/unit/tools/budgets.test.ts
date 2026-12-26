import { expect, test } from "bun:test";
import { budgets, overBudget } from "../../../tools/budgets";

test("each budget is met at its limit, and says so when it is one over or missing", () => {
  const limits = budgets();
  const names = Object.keys(limits);
  expect(names.length).toBeGreaterThan(40);
  expect(overBudget(limits)).toEqual([]);
  for (const name of names) {
    const most = limits[name] ?? 0;
    expect(overBudget({ ...limits, [name]: most + 1 })).toEqual([
      `${name} is ${most + 1}. At most ${most}`,
    ]);
    const { [name]: _, ...rest } = limits;
    expect(overBudget(rest)).toEqual([`${name} was not counted. At most ${most}`]);
  }
});

test("work that did not happen is not under its budget", () => {
  const limits = budgets();
  const broken = (change: Record<string, number>) => overBudget({ ...limits, ...change });
  // As many polls as the hour has time for, no more and no fewer.
  expect(limits["hour-visible.polls"]).toBe(120);
  expect(broken({ "hour-visible.polls": 119 })).toEqual([
    "hour-visible.polls is 119. At least 120",
  ]);
  expect(broken({ "hour-visible.polls": 0, "hour-visible.wakeups": 179 })).toHaveLength(2);
  for (const [name, most] of Object.entries(limits)) {
    const mayBeNone = most === 0 || /styles|layouts/.test(name);
    expect(broken({ [name]: 0 })).toHaveLength(mayBeNone ? 0 : 1);
    expect(broken({ [name]: Number.NaN })).toHaveLength(1);
  }
});
