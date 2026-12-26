import { expect } from "bun:test";

/** Checks that nothing was found. Comparing an element prints the whole page, which takes seconds. */
export function expectGone(found: Element | null): void {
  expect(found === null).toBe(true);
}
