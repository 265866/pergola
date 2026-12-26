import { expect, test } from "bun:test";
import { screen } from "@testing-library/react";
import { Link, type LinkProps } from "../../../index";
import { show } from "../../render";

const AppLink = ({ scroll: _scroll, ...rest }: LinkProps) => <a data-app="" {...rest} />;

test.each([
  ["/items", true],
  ["#host=one", true],
  ["?page=2", true],
  ["https://example.com/", false],
  ["//example.com/", false],
  ["mailto:someone@example.com", false],
])("%s goes through the app: %p", (href, through) => {
  show(<Link href={href}>Go</Link>, { link: AppLink });
  expect(screen.getByRole("link").hasAttribute("data-app")).toBe(through);
});

test("without a link component it is a plain anchor", () => {
  show(
    <Link href="/items" scroll="keep" aria-current="page">
      Go
    </Link>,
  );
  expect(screen.getByRole("link").outerHTML).toBe('<a href="/items" aria-current="page">Go</a>');
});
