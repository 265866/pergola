import { describe, expect, test } from "bun:test";
import { screen } from "@testing-library/react";
import { Button, KeyValue, KeyValueRow } from "../../../index";
import { show } from "../../render";

describe("KeyValue", () => {
  const shown = (label: string) =>
    screen.getByText(label, { selector: "dt" }).nextElementSibling?.textContent;

  test("shows a dash only when there is no value", () => {
    show(
      <KeyValue>
        <KeyValueRow label="none" />
        <KeyValueRow label="null">{null}</KeyValueRow>
        <KeyValueRow label="empty">{""}</KeyValueRow>
        <KeyValueRow label="zero">{0}</KeyValueRow>
        <KeyValueRow label="false">{false}</KeyValueRow>
        {null}
      </KeyValue>,
    );
    expect(["none", "null", "empty", "zero", "false"].map(shown)).toEqual([
      "–",
      "–",
      "–",
      "0",
      "false",
    ]);
  });

  test("is a real list of terms, with the action beside the value", () => {
    const { container } = show(
      <KeyValue label="Item">
        <KeyValueRow label="Id" mono action={<Button>Copy</Button>}>
          it_01
        </KeyValueRow>
      </KeyValue>,
    );
    expect(container.querySelector("dl > div > dt")?.textContent).toBe("Id");
    expect(container.querySelector("dl > div > dd")?.textContent).toBe("it_01Copy");
  });
});
