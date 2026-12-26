import { expect, test } from "bun:test";
import { renderHook } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { useMediaQuery } from "../../../index";

test("is right on the first render", () => {
  const seen: boolean[] = [];
  renderHook(() => seen.push(useMediaQuery("(min-width: 1000px)")));
  expect(seen[0]).toBe(true);
  expect(renderHook(() => useMediaQuery("(max-width: 1000px)")).result.current).toBe(false);
});

test("on a server it returns what it is told to", () => {
  function Shown({ onServer }: { onServer: null | undefined }) {
    const value = useMediaQuery("(min-width: 1px)", onServer);
    return <>{String(value)}</>;
  }
  expect(renderToStaticMarkup(<Shown onServer={null} />)).toBe("null");
  expect(renderToStaticMarkup(<Shown onServer={undefined} />)).toBe("false");
});
