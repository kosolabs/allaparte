import { expect, test, vi } from "vitest";
import * as Y from "yjs";
import { copyInk, Ink, moveDeviceInk } from "./ink.svelte.js";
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

function draw(ink: Ink, from: PagePoint, to: PagePoint, time: number) {
  ink.down(placement, from, 0.5, time);
  ink.move(placement, to, 0.5);
  ink.up(time + 100);
}

const at = (x: number, y: number) => ({ page: 0, x, y });

test("strokes made close together in time and place move as one group", () => {
  const ink = new Ink(new Y.Doc(), "ana");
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
  const ink = new Ink(new Y.Doc(), "ana");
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

function write(ink: Ink, at: PagePoint, value: string) {
  ink.startText(ink.newText(placement, at)!);
  ink.draft!.value = value;
  ink.finishText();
}

test("typed text is kept once finished, and emptying it removes it", () => {
  const doc = new Y.Doc();
  const ink = new Ink(doc, "ana");
  write(ink, at(100, 50), " Watch the drummer\n");
  write(ink, at(200, 50), "  ");
  const values = () =>
    new Ink(doc, "ana").groups.map(({ text }) => text?.value);
  expect(values()).toEqual(["Watch the drummer"]);

  ink.startText(ink.groups[0]);
  ink.draft!.value = "";
  ink.finishText();
  expect(values()).toEqual([]);
  ink.undo();
  expect(values()).toEqual(["Watch the drummer"]);
});

test("text that's moved is pinned to the music where it's dropped", () => {
  const ink = new Ink(new Y.Doc(), "ana");
  write(ink, at(100, 50), "Mute");
  ink.moveText(placement, ink.groups[0], at(300, 80));
  expect(ink.groups[0].anchor.beat).toBe(30);
  expect(ink.groups[0].text).toEqual({ value: "Mute", x: 0, y: 8 });
  ink.undo();
  expect(ink.groups[0].anchor.beat).toBe(10);
});

test("the eraser removes typed text, wherever along it it touches", () => {
  const ink = new Ink(new Y.Doc(), "ana");
  write(ink, at(100, 50), "Watch the drummer");
  write(ink, at(100, 150), "Mute");
  ink.tool = "eraser";
  ink.down(placement, at(200, 52), 0.5, 0);
  ink.up(100);
  expect(ink.groups.map(({ text }) => text?.value)).toEqual(["Mute"]);
});

test("redo brings back what undo took, until something new is drawn", () => {
  const ink = new Ink(new Y.Doc(), "ana");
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

test("each musician's ink is their own, and follows them to their other devices", () => {
  const ipad = new Y.Doc();
  const phone = new Y.Doc();
  ipad.on("update", (update: Uint8Array) => Y.applyUpdate(phone, update));
  const onPhone = new Ink(phone, "ana");

  draw(new Ink(ipad, "ana"), at(100, 50), at(120, 50), 0);

  expect(onPhone.groups).toHaveLength(1);
  expect(new Ink(phone, "ana").groups).toHaveLength(1);
  expect(new Ink(phone, "ben").groups).toHaveLength(0);
});

test("ink kept on the device becomes the ink of the first member to open the piece", () => {
  const items = new Map([["allaparte.annotations.piece", "[{}]"]]);
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => items.get(key) ?? null,
    removeItem: (key: string) => items.delete(key),
  });
  const doc = new Y.Doc();

  moveDeviceInk(doc, "ana", "piece");
  moveDeviceInk(doc, "ben", "piece");

  expect(new Ink(doc, "ana").groups).toHaveLength(1);
  expect(new Ink(doc, "ben").groups).toHaveLength(0);
});

test("the other musicians' ink can be shown alongside a musician's own", () => {
  const doc = new Y.Doc();
  draw(new Ink(doc, "ben"), at(100, 50), at(120, 50), 0);
  const ana = new Ink(doc, "ana");
  draw(ana, at(100, 90), at(120, 90), 0);

  expect(Object.keys(ana.others)).toEqual(["ben"]);
  expect(ana.others.ben).toHaveLength(1);
});

test("clearing removes only the musician's own ink, and undo brings it back", () => {
  const doc = new Y.Doc();
  draw(new Ink(doc, "ben"), at(100, 50), at(120, 50), 0);
  const ana = new Ink(doc, "ana");
  draw(ana, at(100, 90), at(120, 90), 0);

  ana.clear();
  expect(new Ink(doc, "ana").groups).toEqual([]);
  expect(new Ink(doc, "ben").groups).toHaveLength(1);

  ana.undo();
  expect(new Ink(doc, "ana").groups).toHaveLength(1);
});

test("toggling the eraser switches between it and the pen", () => {
  const ink = new Ink(new Y.Doc(), "ana");
  ink.toggleEraser();
  expect(ink.tool).toBe("eraser");
  ink.toggleEraser();
  expect(ink.tool).toBe("pen");
});

test("a musician's ink copied to another copy of the piece joins their ink there, placed anew", () => {
  const yours = new Y.Doc();
  const theirs = new Y.Doc();
  draw(new Ink(yours, "ana"), at(100, 50), at(120, 50), 0);
  draw(new Ink(theirs, "ana"), at(300, 50), at(320, 50), 0);
  draw(new Ink(yours, "bea"), at(500, 50), at(520, 50), 0);

  copyInk(yours, theirs, "ana", (anchor) => ({ ...anchor, measureId: "n" }));

  const groups = new Ink(theirs, "ana").groups;
  expect(groups.map(({ anchor }) => anchor.measureId)).toEqual(["m", "n"]);
  expect(new Ink(theirs, "bea").groups).toEqual([]);
});
