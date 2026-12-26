import { describe, expect, mock, test } from "bun:test";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Badge } from "../../../index";
import { show } from "../../render";

describe("Badge", () => {
  test("is plain text, a link or a toggle", async () => {
    const view = show(<Badge>latest</Badge>);
    expect(screen.queryByRole("button")).toBeNull();
    view.rerender(<Badge href="/v2">v2</Badge>);
    expect(screen.getByRole("link", { name: "v2" }).getAttribute("href")).toBe("/v2");
    const onPressedChange = mock();
    view.rerender(
      <Badge pressed onPressedChange={onPressedChange}>
        drafts
      </Badge>,
    );
    await userEvent.click(screen.getByRole("button", { name: "drafts", pressed: true }));
    expect(onPressedChange).toHaveBeenCalledWith(false);
  });
});
