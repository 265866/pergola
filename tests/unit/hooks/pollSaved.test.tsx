import { beforeAll, expect, spyOn, test } from "bun:test";
import { join } from "node:path";
import { renderHook } from "@testing-library/react";
import { useEffect, useState } from "react";
import { type Poll, usePoll } from "../../../index";
import { pass, pretend, START, server, wrapper } from "./pollKit";

pretend();

interface Overview {
  items: string[];
}
type UseOverview = () => Poll<Overview>;
/** The example of step 6 in LOADING.md as it is printed there, with a `read` of the test. */
let example: (read: unknown) => UseOverview;

const asPrinted = (code: string) => code;
/** What the last paragraph says to change for a page that was drawn ahead. */
const forDrawnPage = (code: string) =>
  code.replace(
    "const [initial] = useState(loadSaved);",
    `const [initial, setInitial] = useState<ReturnType<typeof loadSaved>>();
     useEffect(() => setInitial(loadSaved()), []);`,
  );
async function build(change: (code: string) => string) {
  const text = await Bun.file(join(import.meta.dir, "../../../LOADING.md")).text();
  const step = text.slice(text.indexOf("## 6."), text.indexOf("## 7."));
  const printed = /```tsx\n([\s\S]*?)```/.exec(step)?.[1] ?? "";
  const hook = printed.includes("function useOverview")
    ? change(printed)
    : `function useOverview() {${printed}; return poll; }`;
  const code = new Bun.Transpiler({ loader: "tsx" }).transformSync(hook);
  return (read: unknown) =>
    new Function("read", "usePoll", "useEffect", "useState", `${code}; return useOverview;`)(
      read,
      usePoll,
      useEffect,
      useState,
    ) as UseOverview;
}
beforeAll(async () => {
  example = await build(asPrinted);
});

const saved = (items: unknown, at: unknown) =>
  localStorage.setItem("overview", JSON.stringify({ data: { items }, at }));
const visit = () => {
  const { reads, read, last } = server();
  const useOverview = example(read);
  return { reads, last, ...renderHook(() => useOverview(), { wrapper }) };
};

test.each([
  ["nothing", null],
  ["half a text", "{"],
  ["another thing", '"text"'],
  ["nothing at all", "null"],
  ["what an older release saved", '{"data":{"rows":[]},"at":1}'],
  ["a time that is none", '{"data":{"items":["old"]},"at":"today"}'],
])("with %s saved, the page loads as on a first visit", async (_, text) => {
  if (text !== null) localStorage.setItem("overview", text);
  const { result, reads, last } = visit();
  expect(result.current).toMatchObject({ data: undefined, loading: true });
  expect(reads).toHaveLength(1);
  await last().answer({ items: ["new"] });
  expect(result.current.data).toEqual({ items: ["new"] });
  expect(JSON.parse(localStorage.getItem("overview") ?? "")).toEqual({
    data: { items: ["new"] },
    at: START,
  });
});

test("where storage is blocked, the page works without it", async () => {
  const no = () => {
    throw new DOMException("blocked", "SecurityError");
  };
  const blocked = [
    spyOn(Storage.prototype, "getItem").mockImplementation(no),
    spyOn(Storage.prototype, "setItem").mockImplementation(no),
  ];
  try {
    const { result, last } = visit();
    await last().answer({ items: ["new"] });
    expect(result.current).toMatchObject({ data: { items: ["new"] }, error: null });
  } finally {
    for (const one of blocked) one.mockRestore();
  }
});

test("saved data shows at once, and is read again when its interval has passed", async () => {
  saved(["saved"], START - 5000);
  const { result, reads, unmount } = visit();
  expect(result.current).toMatchObject({ data: { items: ["saved"] }, updatedAt: START - 5000 });
  expect(reads).toHaveLength(0);
  await pass(24_999);
  expect(reads).toHaveLength(0);
  await pass(1);
  expect(reads).toHaveLength(1);
  unmount();

  saved(["old"], START - 60_000);
  const later = visit();
  expect(later.result.current).toMatchObject({ data: { items: ["old"] }, refreshing: true });
  expect(later.reads).toHaveLength(1);
});

test("a page that was drawn ahead shows it in an effect, and the first answer replaces it", async () => {
  const printed = example;
  example = await build(forDrawnPage);
  try {
    saved(["saved"], START - 5000);
    const { result, reads, last } = visit();
    expect(result.current).toMatchObject({ data: { items: ["saved"] }, refreshing: true });
    await last().answer({ items: ["new"] });
    expect(result.current).toMatchObject({ data: { items: ["new"] }, updatedAt: START });
    expect(reads).toHaveLength(1);
  } finally {
    example = printed;
  }
});
