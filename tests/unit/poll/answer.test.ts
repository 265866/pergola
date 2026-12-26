import { expect, test } from "bun:test";
import { answerPolls } from "../../../poll-server";

const data = (changed: number) => ({
  rows: Array.from({ length: 70 }, (_, id) => ({ id, n: id === 5 ? changed : 0 })),
});
/** What a server sends for one changed row to who has the version before and accepts `accept`. */
function typeFor(accept: string | null): string | undefined {
  const answer = answerPolls();
  const ask = (changed: number, ifNoneMatch: string | null) =>
    answer({ key: "a", data: data(changed), ifNoneMatch, accept });
  return ask(1, ask(0, null).headers.ETag ?? null).headers["Content-Type"];
}
const [PATCH, JSON_TYPE] = ["application/json-patch+json", "application/json"];

test.each([
  [`${PATCH}, ${JSON_TYPE}`],
  [PATCH],
  ["Application/JSON-Patch+JSON"],
  [`${JSON_TYPE};q=0.5,${PATCH} ; q=0.9`],
  [`${JSON_TYPE};q=0.5, ${PATCH};Q=0.5`],
  [`text/html, ${PATCH};charset=utf-8;q=1.0`],
])("sends the changes to who asks for them: %p", (accept) => {
  expect(typeFor(accept)).toBe(PATCH);
});

test.each([
  [null],
  [""],
  ["*/*"],
  ["application/*"],
  [`${JSON_TYPE}, ${PATCH};q=0`],
  [`${JSON_TYPE}, ${PATCH}; q=0.000`],
  [`${JSON_TYPE}, ${PATCH};q=0.2`],
  [`${JSON_TYPE}, ${PATCH};q=much`],
  [`${JSON_TYPE}, ${PATCH}-seq`],
  [`${JSON_TYPE}, x-${PATCH}`],
  [`${JSON_TYPE};profile=${PATCH}`],
])("sends all of it to who does not: %p", (accept) => {
  expect(typeFor(accept)).toBe(JSON_TYPE);
});

test("a star means any version, and there always is one", () => {
  const answer = answerPolls();
  const ask = (ifNoneMatch: string) =>
    answer({ key: "a", data: data(0), ifNoneMatch, accept: PATCH });
  expect(ask("*")).toMatchObject({ status: 304, body: null });
  expect(ask(" * ").status).toBe(304);
  expect(ask('"*"').status).toBe(200);
});
