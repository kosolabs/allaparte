import { expect, test } from "vitest";
import { lastTurn, pagesShown } from "./page-turns.js";

test("half pages turn the first and second halves in turn", () => {
  const turns = Array.from({ length: lastTurn("halves", 5) + 1 }, (_, i) => i);
  const shown = turns.map((turn) => pagesShown("halves", turn, 5));
  expect(shown).toEqual([[0, 1], [2, 1], [2, 3], [4, 3], [4]]);
});

test("the last turn brings the last page into view", () => {
  expect(pagesShown("halves", lastTurn("halves", 4), 4)).toEqual([2, 3]);
  expect(pagesShown("pages", lastTurn("pages", 5), 5)).toEqual([4]);
});

test("a one-page piece shows only its page in half pages", () => {
  expect(lastTurn("halves", 1)).toBe(0);
  expect(pagesShown("halves", 0, 1)).toEqual([0]);
});
