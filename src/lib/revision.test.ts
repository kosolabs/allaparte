import { expect, test } from "vitest";
import { areVersions, barNow, correspondence, revise } from "./revision.js";

function score(bars: string[], parts: [id: string, name: string][] = []) {
  return {
    global: { measures: bars.map((id) => ({ id })) },
    parts: parts.map(([id, name]) => ({ id, name })),
    layouts: [{ content: parts.map(([id]) => ({ sources: [{ part: id }] })) }],
  };
}

test("ink on a removed bar moves to the closest bar kept before it, or after it at the start", () => {
  const current = score(["a", "b", "c", "d", "e"]);
  const next = score(["b", "new", "d"]);

  const revision = revise(current, next);

  expect(revision.added).toBe(1);
  expect(revision.removedBars).toEqual(
    new Map([
      ["a", "b"],
      ["c", "b"],
      ["e", "d"],
    ]),
  );
});

test("refuses a score that shares no bars with the piece", () => {
  expect(() => revise(score(["a"]), score(["x"]))).toThrow();
});

test("parts keep their IDs by name, and a new part takes an unused one", () => {
  const current = score(
    ["a"],
    [
      ["P1", "Violin"],
      ["P2", "Viola"],
      ["P3", "Cello"],
    ],
  );
  const next = score(
    ["a"],
    [
      ["P1", "Flute"],
      ["P2", "Violin"],
      ["P3", "Cello"],
    ],
  );

  const { mnx } = revise(current, next);

  expect(mnx).toMatchObject(
    score(
      ["a"],
      [
        ["P4", "Flute"],
        ["P1", "Violin"],
        ["P3", "Cello"],
      ],
    ),
  );
});

test("ink follows a bar through each revision that removed it", () => {
  const removedBars = new Map([
    ["a", "b"],
    ["b", "c"],
  ]);
  const exists = (id: string) => id === "c";

  expect(barNow("a", removedBars, exists)).toBe("c");
  expect(barNow("c", removedBars, exists)).toBe("c");
});

test("removed bars pointing at each other don't trap ink", () => {
  const removedBars = new Map([
    ["a", "b"],
    ["b", "a"],
  ]);

  expect(["a", "b"]).toContain(barNow("a", removedBars, () => false));
});

test("pieces are versions of each other when half the shorter's bars are in the other", () => {
  expect(areVersions(["a", "b", "c", "d"], ["a", "b", "x", "y", "z"])).toBe(
    true,
  );
  expect(areVersions(["a", "b", "c", "d"], ["a", "x", "y", "z"])).toBe(false);
  expect(areVersions(["a", "b"], ["b", "a", "c", "d", "e", "f"])).toBe(true);
  expect(areVersions([], ["a"])).toBe(false);
});

test("what's on one copy goes to the same bar of another, or the one before, and the part of the same name", () => {
  const yours = score(
    ["a", "b", "c"],
    [
      ["P1", "Violin"],
      ["P2", "Cello"],
    ],
  );
  const theirs = score(
    ["a", "c", "d"],
    [
      ["X1", "Cello"],
      ["X2", "Violin"],
    ],
  );

  const { bar, part } = correspondence(revise(yours, theirs), theirs);

  expect(["a", "b", "c"].map(bar)).toEqual(["a", "a", "c"]);
  expect(["P1", "P2"].map(part)).toEqual(["X2", "X1"]);
});
