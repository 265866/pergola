import { afterAll, expect, test } from "bun:test";
import { join } from "node:path";
import { AnswerError, readChanges } from "../../poll";
import { answerPolls, type PollAnswer } from "../../poll-server";
import { launch } from "./harness";

interface Data {
  items: { id: number; up: boolean; name: string }[];
}
const make = (changed = 0): Data => ({
  items: Array.from({ length: 70 }, (_, id) => ({
    id,
    up: !(changed > 0 && id === 5),
    name: `example/item-${id}-${id === 5 ? changed : 0}`,
  })),
});

let now: Data = make();
let sent: { status: number; bytes: number; type: string | null }[] = [];
let mangle = (answer: PollAnswer): PollAnswer => answer;
const answer = answerPolls({ versions: 3 });
const plain = new Map<string, (request: Request) => Response>();
/** A real server and real requests, on this machine only. */
const server = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  fetch(request) {
    const { pathname } = new URL(request.url);
    const other = plain.get(pathname);
    if (other) return other(request);
    const { status, headers, body } = mangle(
      answer({
        key: pathname,
        data: now,
        ifNoneMatch: request.headers.get("If-None-Match"),
        accept: request.headers.get("Accept"),
      }),
    );
    sent.push({ status, bytes: body?.length ?? 0, type: headers["Content-Type"] ?? null });
    return new Response(body, { status, headers });
  },
});
afterAll(() => server.stop(true));

const reader = (path: string) => {
  const read = readChanges<Data>((request) => fetch(new URL(path, server.url), request));
  let previous: unknown;
  return async () => {
    const data = await read({ signal: new AbortController().signal, previous });
    previous = data;
    return data;
  };
};

test("all of it at first, then nothing, then only what changed", async () => {
  sent = [];
  now = make();
  const read = reader("/a");
  const first = await read();
  expect(first).toEqual(now);
  expect(await read()).toBe(first);
  now = make(1);
  const second = await read();
  expect(second).toEqual(now);
  expect(second.items[6]).toBe(first.items[6] as never);
  expect(await read()).toBe(second);
  expect(sent.map(({ status }) => status)).toEqual([200, 304, 200, 304]);
  expect(sent[1]?.bytes).toBe(0);
  expect(sent[2]?.type).toBe("application/json-patch+json");
  expect(sent[2]?.bytes).toBeLessThan((sent[0]?.bytes ?? 0) / 20);
});

test("an asker that is too far behind gets all of it", async () => {
  const read = reader("/b");
  now = make();
  await read();
  const other = reader("/b");
  for (let turn = 1; turn < 5; turn += 1) {
    now = make(turn);
    await other();
  }
  sent = [];
  expect(await read()).toEqual(now);
  expect(sent.map(({ type }) => type)).toEqual(["application/json"]);
});

test("changes to something else than what is here are thrown away, and all of it is read", async () => {
  now = make();
  const read = reader("/c");
  await read();
  now = make(2);
  for (const wrong of [{ "Delta-Base": '"other"' }, { "X-Body": "[" }]) {
    sent = [];
    mangle = (given) =>
      given.headers["Delta-Base"]
        ? {
            ...given,
            headers: { ...given.headers, ...wrong },
            body: "X-Body" in wrong ? '[{"op":"remove","path":"/nothing"}]' : given.body,
          }
        : given;
    now = make((now.items[5]?.name.length ?? 0) + sent.length + ("X-Body" in wrong ? 7 : 3));
    expect(await read()).toEqual(now);
    expect(sent).toHaveLength(2);
  }
  mangle = (given) => given;
});

test("a server that knows none of this is read as before, and a no is an error", async () => {
  plain.set("/plain", (request) => {
    expect(request.headers.get("If-None-Match")).toBeNull();
    return Response.json(make());
  });
  const read = reader("/plain");
  const first = await read();
  expect(await read()).toBe(first);
  plain.set("/no", () => new Response("no", { status: 401 }));
  const failed = await reader("/no")().catch((error: unknown) => error);
  expect(failed).toBeInstanceOf(AnswerError);
  expect(failed).toMatchObject({ status: 401 });
});

test("a tag that was marked weak on the way still counts", () => {
  const ask = (ifNoneMatch: string | null) =>
    answer({ key: "weak", data: { a: 1 }, ifNoneMatch, accept: null });
  const { ETag: tag = "" } = ask(null).headers;
  expect(ask(`"x", W/${tag}`).status).toBe(304);
  expect(ask('"x"').status).toBe(200);
});

test("keeps no more keys and versions than it was told to", () => {
  const few = answerPolls({ versions: 2, keys: 2 });
  const ask = (key: string, data: unknown, tag: string | null = null) =>
    few({ key, data, ifNoneMatch: tag, accept: "application/json-patch+json" });
  const long = (value: number) => ({ value, text: "words ".repeat(50) });
  const { ETag: tag = null } = ask("a", long(1)).headers;
  expect(ask("a", long(2), tag).headers["Delta-Base"]).toBe(tag as string);
  ask("a", long(3));
  expect(ask("a", long(4), tag).headers["Delta-Base"]).toBeUndefined();
  const { ETag: newest = null } = ask("a", long(4)).headers;
  ask("b", 1);
  ask("c", 1);
  expect(ask("a", long(5), newest).headers["Delta-Base"]).toBeUndefined();
});

test("in a browser, through its own cache and its own fetch", async () => {
  const built = await Bun.build({
    entrypoints: ["/entry.ts"],
    files: {
      "/entry.ts": `import { readChanges } from ${JSON.stringify(join(import.meta.dir, "../../poll.ts"))};
        Object.assign(window, { readChanges });`,
    },
    root: join(import.meta.dir, "../.."),
    target: "browser",
    format: "iife",
  });
  const script = (await built.outputs[0]?.text()) ?? "";
  plain.set(
    "/page",
    () =>
      new Response("<!doctype html><title>Poll</title>", {
        headers: { "Content-Type": "text/html" },
      }),
  );
  const browser = await launch();
  try {
    const page = await browser.newPage();
    await page.goto(new URL("/page", server.url).href);
    await page.evaluate(script);
    const read = () =>
      page.evaluate(async () => {
        const held = window as unknown as {
          readChanges: typeof readChanges;
          read?: (context: { signal: AbortSignal; previous: unknown }) => Promise<unknown>;
          previous?: unknown;
        };
        held.read ??= held.readChanges((request) => fetch("/chromium", request));
        const { previous } = held;
        held.previous = await held.read({ signal: new AbortController().signal, previous });
        return { data: held.previous, same: held.previous === previous };
      });
    sent = [];
    now = make();
    expect(await read()).toEqual({ data: now, same: false });
    expect(await read()).toEqual({ data: now, same: true });
    now = make(4);
    expect(await read()).toEqual({ data: now, same: false });
    expect(await read()).toEqual({ data: now, same: true });
    expect(sent.map(({ status }) => status)).toEqual([200, 304, 200, 304]);
    expect(sent[2]?.type).toBe("application/json-patch+json");
  } finally {
    await browser.close();
  }
});

test("a part that React hid during the sign-out never shows its old data, not for one frame", async () => {
  const root = join(import.meta.dir, "../..");
  const built = await Bun.build({
    entrypoints: ["/entry.tsx"],
    files: {
      "/entry.tsx": `
        import { Activity, useMemo, useState } from "react";
        import { createRoot } from "react-dom/client";
        import { createPollCache, usePoll } from ${JSON.stringify(join(root, "index.ts"))};
        const cache = createPollCache();
        let answer = async () => "secret";
        const read = () => answer();
        function Part({ isPaused }) {
          const { data } = usePoll({ key: "a", read: isPaused ? null : read, every: null, cache });
          return <p>{data ?? "nothing"}</p>;
        }
        function Page() {
          const [state, set] = useState({ isHidden: false, isPaused: false });
          // The same element, so React does not draw the part again only because it returns.
          const part = useMemo(() => <Part isPaused={state.isPaused} />, [state.isPaused]);
          window.set = (next) => set((now) => ({ ...now, ...next }));
          return (
            <Activity mode={state.isHidden ? "hidden" : "visible"}>
              {part}
            </Activity>
          );
        }
        window.signOut = () => { answer = () => new Promise(() => {}); cache.clear(); };
        createRoot(document.getElementById("root")).render(<Page />);`,
    },
    root,
    target: "browser",
    format: "iife",
    define: { "process.env.NODE_ENV": '"production"' },
  });
  const script = (await built.outputs[0]?.text()) ?? "";
  plain.set(
    "/hidden",
    () =>
      new Response('<!doctype html><title>Poll</title><div id="root"></div>', {
        headers: { "Content-Type": "text/html" },
      }),
  );
  const browser = await launch();
  try {
    for (const isPaused of [false, true]) {
      const page = await browser.newPage();
      await page.goto(new URL("/hidden", server.url).href);
      await page.evaluate(script);
      await page.waitForFunction(() => document.querySelector("p")?.textContent === "secret");
      const seen = await page.evaluate(async (pauses) => {
        const held = window as unknown as { set: (next: object) => void; signOut: () => void };
        const rest = () => new Promise((resolve) => setTimeout(resolve, 50));
        held.set({ isPaused: pauses });
        await rest();
        held.set({ isHidden: true });
        await rest();
        held.signOut();
        await rest();
        const texts: string[] = [];
        // It runs right after React has changed the page, and so before the browser can paint.
        new MutationObserver(() => {
          const part = document.querySelector("p");
          if (part?.checkVisibility()) texts.push(part.textContent ?? "");
        }).observe(document, {
          subtree: true,
          childList: true,
          attributes: true,
          characterData: true,
        });
        held.set({ isHidden: false });
        await rest();
        return texts;
      }, isPaused);
      expect(seen.length).toBeGreaterThan(0);
      expect(new Set(seen)).toEqual(new Set(["nothing"]));
      await page.close();
    }
  } finally {
    await browser.close();
  }
});
