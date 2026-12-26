import { expect, test } from "bun:test";
import { act, renderHook } from "@testing-library/react";
import { usePoll } from "../../../index";
import { readChanges } from "../../../poll";
import { answerPolls, type PollAnswer } from "../../../poll-server";
import { pass, pretend, wrapper } from "../hooks/pollKit";

pretend();

interface Row {
  id: number;
  n: number;
  price: number;
  meta?: { x: number };
}
const rows = (count = 70): Row[] =>
  Array.from({ length: count }, (_, id) => ({ id, n: id, price: id * 2, meta: { x: id } }));

/** The hook, the reader and the server together, without a network between them. */
async function page(mangle: (answer: PollAnswer) => Partial<PollAnswer> = () => ({})) {
  const answer = answerPolls();
  const state = { data: { rows: rows() } as unknown };
  const sent: string[] = [];
  const read = readChanges<{ rows: Row[] }>(async ({ headers }) => {
    const given = answer({
      key: "a",
      data: state.data,
      ifNoneMatch: headers["If-None-Match"],
      accept: headers.Accept,
    });
    const { status, headers: all, body } = { ...given, ...mangle(given) };
    sent.push(status === 304 ? "nothing" : given.headers["Delta-Base"] ? "changes" : "all");
    return new Response(body, { status, headers: all });
  });
  const { result } = renderHook(() => usePoll({ key: "a", read, every: null }), { wrapper });
  await pass(0);
  const reload = async (next?: unknown) => {
    if (next !== undefined) state.data = next;
    await act(() => result.current.reload());
    return result.current.data;
  };
  return { sent, reload, data: () => result.current.data };
}

const edited = () => rows().map((row) => (row.id === 5 ? { ...row, price: 27 } : row));
test.each([
  ["a row came first and one changed", () => [{ id: 900, n: 900, price: 8 }, ...edited()]],
  ["two rows went first and one changed", () => edited().slice(2)],
  ["the last rows went and one changed", () => edited().slice(0, -3)],
  ["one changed", edited],
  ["the order is another", () => edited().toReversed()],
])("the next poll sends nothing after %s", async (_, change) => {
  const { sent, reload } = await page();
  const next = { rows: change() };
  expect(await reload(next)).toEqual(next);
  const { length } = sent;
  await reload();
  await reload();
  expect(sent.slice(length)).toEqual(["nothing", "nothing"]);
  expect(sent[0]).toBe("all");
});

test("the next poll sends nothing after changes that did not fit and a full answer", async () => {
  let breaks = true;
  const { sent, reload } = await page((given) => {
    if (!breaks || !given.headers["Delta-Base"]) return {};
    breaks = false;
    return { body: '[{"op":"remove","path":"/nothing"}]' };
  });
  await reload({ rows: edited() });
  await reload();
  expect(sent).toEqual(["all", "changes", "all", "nothing"]);
});

test.each([
  ["application/json-patch+json"],
  ["Application/JSON-Patch+JSON; charset=utf-8"],
  ["application/json-patch+json ;charset=utf-8"],
])("changes are changes, however their type is written: %p", async (type) => {
  const { sent, reload } = await page((given) =>
    given.headers["Delta-Base"] ? { headers: { ...given.headers, "Content-Type": type } } : {},
  );
  expect(await reload({ rows: edited() })).toEqual({ rows: edited() });
  await reload();
  expect(sent).toEqual(["all", "changes", "nothing"]);
});

test("a type that only begins the same is an answer of its own", async () => {
  const { reload } = await page((given) =>
    given.headers["Delta-Base"]
      ? {
          headers: { ...given.headers, "Content-Type": "application/json-patch+json-seq" },
          body: "[1]",
        }
      : {},
  );
  expect(await reload({ rows: edited() })).toEqual([1] as never);
});

test.each([
  [[{ op: "replace", path: "amount", value: { amount: 27 } }]],
  [[{ op: "replace", path: "/rows/5" }]],
  [{ rows: [] }],
  [null],
])("changes that make no sense are read again as a whole: %p", async (body) => {
  const { sent, reload } = await page((given) =>
    given.headers["Delta-Base"] ? { body: JSON.stringify(body) } : {},
  );
  expect(await reload({ rows: edited() })).toEqual({ rows: edited() });
  expect(sent).toEqual(["all", "changes", "all"]);
});
