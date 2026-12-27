import { expect, test } from "bun:test";
import { limit } from "../../../bench/lib/limit";

test("runs so many at a time, in order, and gives what each returned", async () => {
  let running = 0;
  let most = 0;
  const jobs = [30, 5, 20, 1, 1].map((ms, index) => async () => {
    running += 1;
    most = Math.max(most, running);
    await Bun.sleep(ms);
    running -= 1;
    return index;
  });
  expect(await limit(2, jobs)).toEqual([0, 1, 2, 3, 4]);
  expect(most).toBe(2);
});

test("after a failure it begins nothing more, and waits for what runs", async () => {
  const ended: string[] = [];
  const jobs = [
    async () => {
      await Bun.sleep(5);
      throw new Error("no browser");
    },
    async () => {
      await Bun.sleep(30);
      ended.push("slow");
    },
    async () => void ended.push("never begun"),
  ];
  await expect(limit(2, jobs)).rejects.toThrow("no browser");
  expect(ended).toEqual(["slow"]);
});
