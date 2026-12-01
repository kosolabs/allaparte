import { expect, test } from "vitest";
import { latestOnly } from "./latest-only.js";

test("calls made while one runs collapse into the newest", async () => {
  const started: number[] = [];
  const finishers: (() => void)[] = [];
  const run = latestOnly(async (args: number) => {
    started.push(args);
    await new Promise<void>((resolve) => finishers.push(resolve));
  });

  run(1);
  run(2);
  run(3);
  expect(started).toEqual([1]);

  finishers.shift()!();
  await Promise.resolve();
  await Promise.resolve();
  expect(started).toEqual([1, 3]);

  finishers.shift()!();
  await Promise.resolve();
  await Promise.resolve();
  run(4);
  expect(started).toEqual([1, 3, 4]);
});
