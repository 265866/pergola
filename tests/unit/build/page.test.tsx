import { describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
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
  const options = { title: "Hi", scripts: [], css: "" };
  const plain = await drawPage({ ...options, app: <p>Hi</p> });
  const form = await drawPage({ ...options, app: <form /> });
  expect(plain.html).not.toContain('"submit"');
  expect(form.html).toContain('"submit"');
  const scripts = [...form.html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
    ([, text = ""]) => text,
  );
  expect(
    scripts.map((text) => `'sha256-${createHash("sha256").update(text).digest("base64")}'`),
  ).toEqual([form.hashes.script]);
});
