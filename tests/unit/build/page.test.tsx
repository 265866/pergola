import { describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { PergolaProvider, UpdatedAgo } from "../../../index";
import { drawPage, strictMarkup } from "../../../page";

const page = (css: string) => drawPage({ app: <p>Hi</p>, title: "Hi", scripts: [], css });

test("the hash that is written down is the one of the script", () => {
  const { markup, script, hash } = strictMarkup('<p style="width:5px">a</p>');
  expect(markup).toBe('<p data-pg-style="width:5px">a</p>');
  const text = /^<script>(.+)<\/script>$/.exec(script)?.[1] ?? "";
  expect(hash).toBe(`'sha256-${createHash("sha256").update(text).digest("base64")}'`);
  expect(strictMarkup("<p>a</p>")).toEqual({ markup: "<p>a</p>", script: "", hash: "" });
});

describe("addresses in the styles of a drawn page", () => {
  test.each([
    'url("/a.woff2")',
    'url( "/a.woff2" )',
    "url( /a.png )",
    "url(\n\t'/a.png'\n)",
    "url(#mask)",
    'url( "https://example.com/a.png" )',
    "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 1 1'%3E%3C/svg%3E\")",
    "url( data:image/png;base64,AAAA )",
  ])("%s is fine", async (address) => {
    expect((await page(`a { background: ${address} }`)).html).toContain(address);
  });

  test.each([
    ['url("./a.woff2")', "./a.woff2"],
    ["url( a.png )", "a.png"],
    ["url(' ../a b.png')", "../a b.png"],
    ['url(/ok.png), url( "fonts/a.woff2" )', "fonts/a.woff2"],
  ])("%s is refused by its name", (address, named) => {
    expect(page(`a { background: ${address} }`)).rejects.toThrow(`"${named}"`);
  });
});

test("only a page with a form holds back what is sent too early", async () => {
  const options = { title: "Hi", scripts: ["/app.js"], css: "" };
  const plain = await drawPage({ ...options, app: <p>Hi</p> });
  const form = await drawPage({ ...options, app: <form /> });
  expect(plain.html).not.toContain('"submit"');
  expect(form.html).toContain('"submit"');
  // Nothing would ever let go of it.
  expect((await drawPage({ ...options, scripts: [], app: <form /> })).html).not.toContain(
    '"submit"',
  );
  const scripts = [...form.html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
    ([, text = ""]) => text,
  );
  expect(
    scripts.map((text) => `'sha256-${createHash("sha256").update(text).digest("base64")}'`),
  ).toEqual([form.hashes.script]);
});

test("the scripts that the first one needs run before it, each by itself", async () => {
  const { html } = await drawPage({
    app: <p>Hi</p>,
    title: "Hi",
    scripts: ["/app.js", "/react.js", "/pergola.js"],
  });
  const found = [...html.matchAll(/<script type="module" crossorigin src="([^"]+)"><\/script>/g)];
  expect(found.map(([, src]) => src)).toEqual(["/react.js", "/pergola.js", "/app.js"]);
  const none = await drawPage({ app: <p>Hi</p>, title: "Hi", scripts: [] });
  expect(none.html).not.toContain("module");
});

test("only a page that waits to say when its data was read gets ready to write dates", async () => {
  const draw = (at: number | null) =>
    drawPage({
      app: (
        <PergolaProvider serverNow={0}>
          <UpdatedAgo at={at} />
        </PergolaProvider>
      ),
      title: "Hi",
      scripts: [],
    });
  const plain = await drawPage({ app: <p>Hi</p>, title: "Hi", scripts: [] });
  expect(plain.html).not.toContain("Intl");
  const { html, hashes } = await draw(null);
  const script = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1] ?? "";
  expect(script).toContain("Intl");
  expect(hashes.script).toBe(`'sha256-${createHash("sha256").update(script).digest("base64")}'`);
});
