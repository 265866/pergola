import { expect } from "bun:test";
import { type RenderResult, render } from "@testing-library/react";
import type { ReactElement } from "react";
import { PergolaProvider, type PergolaProviderProps } from "../index";

/** Renders inside a provider, with a clock that stands still at 1,000,000 seconds. */
export const NOW = 1_000_000_000;

export function show(ui: ReactElement, props: PergolaProviderProps = {}): RenderResult {
  return render(ui, {
    wrapper: ({ children }) => (
      <PergolaProvider now={() => NOW} {...props}>
        {children}
      </PergolaProvider>
    ),
  });
}

/** Checks focus. Comparing two elements directly prints the whole page when it fails. */
export function expectFocus(element: Element | null): void {
  const name = (one: Element | null) => one?.outerHTML.slice(0, 120) ?? "nothing";
  if (document.activeElement !== element) {
    expect(name(document.activeElement)).toBe(`focus on ${name(element)}`);
  }
  expect(document.activeElement === element).toBe(true);
}
