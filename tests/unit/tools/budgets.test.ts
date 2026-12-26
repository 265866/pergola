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
