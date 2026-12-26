import { describe, expect, test } from "bun:test";
import { act, render } from "@testing-library/react";
import { Activity, StrictMode } from "react";
import { createPollCache, type PollCache, usePoll } from "../../../index";
import { pass, poll, pretend, server, wrapper } from "./pollKit";

pretend();

/** The cache keeps a hundred keys, so each of these pages has more on screen than that. */
const names = (count: number) => Array.from({ length: count }, (_, index) => `${index}`);

let reads: string[] = [];
let version = "";
function Part({ name, cache, paused }: { name: string; cache: PollCache; paused: boolean }) {
  const read = async () => {
    reads.push(name);
    return name + version;
  };
  const { data } = usePoll({ key: name, read: paused ? null : read, every: null, cache });
  return <li>{data}</li>;
}
function List({ count, ...rest }: { count: number; cache: PollCache; paused: boolean }) {
  return names(count).map((name) => <Part key={name} name={name} {...rest} />);
}
const shown = (box: Element) =>
  [...box.querySelectorAll("li")].map((item) => item.textContent).filter(Boolean);

describe.each([
  ["once", false],
  ["in strict mode", true],
])("with more keys on screen than the cache keeps, mounted %s", (_, reactStrictMode) => {
  test.each([101, 250])("signing out leaves nothing of %p on screen", async (count) => {
    reads = [];
    const cache = createPollCache();
    const page = render(<List count={count} cache={cache} paused={false} />, {
      wrapper,
      reactStrictMode,
    });
    await pass(0);
    expect(shown(page.container)).toEqual(names(count));
    page.rerender(<List count={count} cache={cache} paused />);
    await act(async () => cache.clear());
    expect(shown(page.container)).toEqual([]);
  });

  test("a write is read again by every one of them", async () => {
    reads = [];
    const cache = createPollCache();
    render(<List count={150} cache={cache} paused={false} />, { wrapper, reactStrictMode });
    await pass(0);
    expect(reads).toHaveLength(150);
    reads = [];
    await act(async () => cache.invalidate("0"));
    expect(reads).toEqual(["0"]);
    reads = [];
    await act(async () => cache.invalidate(null));
    expect(reads.toSorted()).toEqual(names(150).toSorted());
  });

  test("the ones used last stay when all of them leave", async () => {
    const cache = createPollCache();
    const page = render(<List count={150} cache={cache} paused={false} />, {
      wrapper,
      reactStrictMode,
    });
    await pass(0);
    page.unmount();
    await pass(0);
    const { read } = server();
    const back = (key: string) => poll({ key, read, cache, every: null }).result.current;
    expect(back("149")).toMatchObject({ data: "149", loading: false });
    expect(back("0")).toMatchObject({ data: undefined, loading: true });
  });
});

/** React keeps the state of a hidden part and takes away its effects, so nobody uses its data. */
function Hideable({ cache, hidden, twin }: { cache: PollCache; hidden: boolean; twin: boolean }) {
  return (
    <>
      <Activity mode={hidden ? "hidden" : "visible"}>
        <Part name="kept" cache={cache} paused={false} />
      </Activity>
      {twin ? <Part name="kept" cache={cache} paused={false} /> : null}
    </>
  );
}

test("a part that comes back after its key was forgotten shares it again", async () => {
  const cache = createPollCache();
  const page = render(<Hideable cache={cache} hidden={false} twin={false} />, { wrapper });
  await pass(0);
  page.rerender(<Hideable cache={cache} hidden twin={false} />);
  await pass(0);
  const others = render(<List count={120} cache={cache} paused={false} />, { wrapper });
  await pass(0);
  others.unmount();
  await pass(0);
  // Another part begins the key anew before the first one returns.
  page.rerender(<Hideable cache={cache} hidden twin />);
  await pass(0);
  reads = [];
  page.rerender(<Hideable cache={cache} hidden={false} twin />);
  await pass(0);
  expect(reads).toEqual([]);
  expect(shown(page.container)).toEqual(["kept", "kept"]);
  version = " again";
  await act(async () => cache.invalidate("kept"));
  version = "";
  expect(reads).toEqual(["kept"]);
  expect(shown(page.container)).toEqual(["kept again", "kept again"]);
});

test("a part that was hidden during the sign-out returns without its data", async () => {
  const cache = createPollCache();
  const { read, last } = server();
  const Kept = ({ hidden }: { hidden: boolean }) => (
    <StrictMode>
      <Activity mode={hidden ? "hidden" : "visible"}>
        <Secret />
      </Activity>
    </StrictMode>
  );
  const Secret = () => <p>{usePoll({ key: "kept", read, every: null, cache }).data}</p>;
  const page = render(<Kept hidden={false} />, { wrapper });
  await last().answer("secret");
  expect(page.container.textContent).toBe("secret");
  page.rerender(<Kept hidden />);
  await pass(0);
  act(() => cache.clear());
  page.rerender(<Kept hidden={false} />);
  expect(page.container.textContent).toBe("");
  await last().answer("new");
  expect(page.container.textContent).toBe("new");
});
