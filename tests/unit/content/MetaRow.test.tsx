import { describe, expect, test } from "bun:test";
import { screen } from "@testing-library/react";
import { MetaRow } from "../../../index";
import { show } from "../../render";

describe("MetaRow", () => {
  test("skips what is empty and keeps the rest as it is", () => {
    const { container } = show(
      <MetaRow>
        Repository
        {null}
        {false}
        {""}
        <a href="/owner">example</a>
      </MetaRow>,
    );
    expect(container.querySelectorAll(".pg-meta-item")).toHaveLength(2);
    expect(screen.getByRole("link", { name: "example" })).toBeTruthy();
  });
});
