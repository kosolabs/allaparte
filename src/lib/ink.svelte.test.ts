import { beforeEach, expect, test, vi } from "vitest";
import { Ink } from "./ink.svelte.js";
import type { InkPlacement, PagePoint } from "./ink-placement.js";

// One staff along the top of page 0, ten units per staff space, with beats
// ten units apart.
const placement: InkPlacement = {
  spatium: 10,
  anchorNear: ({ x }) => ({
    measureId: "m",
    partId: "p",
    staff: 0,
    beat: x / 10,
  }),
  origin: ({ beat }) => ({ page: 0, x: beat * 10, y: 0 }),
};

beforeEach(() => {
  const items = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => items.set(key, value),
  });
});

function draw(ink: Ink, from: PagePoint, to: PagePoint, time: number) {
  ink.down(placement, from, 0.5, time);
  ink.move(placement, to, 0.5);
  ink.up(time + 100);
}

const at = (x: number, y: number) => ({ page: 0, x, y });

test("strokes made close together in time and place move as one group", () => {
  const ink = new Ink("piece");
  draw(ink, at(100, 50), at(120, 50), 0);
  draw(ink, at(140, 50), at(160, 50), 1000);
  expect(ink.groups).toHaveLength(1);
  expect(ink.groups[0].strokes).toHaveLength(2);

  draw(ink, at(180, 50), at(200, 50), 3000);
  expect(ink.groups).toHaveLength(2);

  draw(ink, at(500, 50), at(520, 50), 3200);
  expect(ink.groups).toHaveLength(3);

  ink.breakGroup();
  draw(ink, at(530, 50), at(540, 50), 3400);
  expect(ink.groups).toHaveLength(4);
});

test("the eraser marks the strokes it touches, removes them when it lifts, and undo brings them back", () => {
  const ink = new Ink("piece");
  draw(ink, at(100, 50), at(120, 50), 0);
  draw(ink, at(100, 90), at(120, 90), 1000);
  const drawn = JSON.parse(JSON.stringify(ink.groups));

  ink.tool = "eraser";
  ink.down(placement, at(100, 45), 0.5, 2000);
  ink.move(placement, at(100, 55), 0.5);
  const touched = ink.groups[0].strokes[0];
  expect(ink.isErasing(touched)).toBe(true);
  expect(ink.groups).toEqual(drawn);
  ink.up(2100);
  expect(ink.groups).toEqual(drawn.slice(1));

  ink.undo();
  expect(ink.groups).toEqual(drawn);
  ink.undo();
  expect(ink.groups).toEqual(drawn.slice(0, 1));
});

test("redo brings back what undo took, until something new is drawn", () => {
  const ink = new Ink("piece");
  draw(ink, at(100, 50), at(120, 50), 0);
  draw(ink, at(100, 90), at(120, 90), 1000);
  const drawn = JSON.parse(JSON.stringify(ink.groups));

  ink.undo();
  ink.undo();
  expect(ink.groups).toEqual([]);
  ink.redo();
  expect(ink.groups).toEqual(drawn.slice(0, 1));
  ink.redo();
  expect(ink.groups).toEqual(drawn);
  expect(ink.canRedo).toBe(false);

  ink.undo();
  draw(ink, at(300, 50), at(320, 50), 5000);
  expect(ink.canRedo).toBe(false);
});

test("ink is kept on the device for each piece", () => {
  draw(new Ink("piece"), at(100, 50), at(120, 50), 0);
  expect(new Ink("piece").groups).toHaveLength(1);
  expect(new Ink("other").groups).toHaveLength(0);
});
