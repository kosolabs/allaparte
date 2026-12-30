import { expect, test } from "vitest";
import * as Y from "yjs";
import {
  noteTitle,
  entryBeside,
  piecesBeside,
  Setlists,
  type Setlist,
} from "./setlists.js";

const library = ["intro", "ballad", "closer"];

function setlists(doc = new Y.Doc(), pieces = library) {
  return new Setlists(doc, (id) => pieces.includes(id));
}

function shape(setlist: Setlist | undefined) {
  return setlist?.entries.map((entry) =>
    entry.type === "piece" ? entry.pieceId : `— ${entry.note}`,
  );
}

test("a setlist keeps pieces and notes in the order they're arranged", () => {
  const lists = setlists();
  const id = lists.create("Friday");
  lists.addPiece(id, "intro");
  lists.noteText(lists.addNote(id))!.insert(0, "Set 2");
  lists.addPiece(id, "ballad");
  lists.addPiece(id, "closer");

  const [, note, , closer] = lists.get(id)!.entries;
  lists.move(id, 3, 2);
  lists.noteText(note.id)!.insert(5, "nd half");
  expect(shape(lists.get(id))).toEqual([
    "intro",
    "— Set 2nd half",
    "closer",
    "ballad",
  ]);

  lists.removeEntry(id, closer.id);
  expect(shape(lists.get(id))).toEqual(["intro", "— Set 2nd half", "ballad"]);
});

test("setlists are listed by name, and can be renamed and deleted", () => {
  const lists = setlists();
  const friday = lists.create("Friday");
  lists.create("Christmas");
  lists.rename(friday, "Anniversary");
  expect(lists.all.map(({ name }) => name)).toEqual([
    "Anniversary",
    "Christmas",
  ]);
  lists.remove(friday);
  expect(lists.get(friday)).toBeUndefined();
  expect(lists.all.map(({ name }) => name)).toEqual(["Christmas"]);
});

test("a piece deleted from the library drops out of setlists", () => {
  const doc = new Y.Doc();
  const lists = setlists(doc);
  const id = lists.create("Friday");
  lists.addPiece(id, "intro");
  lists.addPiece(id, "ballad");
  lists.addPiece(id, "closer");

  const afterDelete = setlists(doc, ["intro", "closer"]);
  expect(shape(afterDelete.get(id))).toEqual(["intro", "closer"]);
  afterDelete.move(id, 1, 0);
  expect(shape(afterDelete.get(id))).toEqual(["closer", "intro"]);
});

test("pieces added on two devices at once are both kept", () => {
  const ipad = new Y.Doc();
  const phone = new Y.Doc();
  const id = setlists(ipad).create("Friday");
  Y.applyUpdate(phone, Y.encodeStateAsUpdate(ipad));

  setlists(ipad).addPiece(id, "intro");
  setlists(phone).addPiece(id, "closer");
  Y.applyUpdate(phone, Y.encodeStateAsUpdate(ipad));
  Y.applyUpdate(ipad, Y.encodeStateAsUpdate(phone));

  expect(shape(setlists(ipad).get(id))?.sort()).toEqual(["closer", "intro"]);
  expect(shape(setlists(phone).get(id))).toEqual(shape(setlists(ipad).get(id)));
});

test("a piece in a setlist twice leads on to what follows each", () => {
  const lists = setlists();
  const id = lists.create("Friday");
  for (const pieceId of ["intro", "ballad", "intro", "closer"]) {
    lists.addPiece(id, pieceId);
  }
  const setlist = lists.get(id)!;
  const [first, ballad, again, closer] = setlist.entries;

  expect(entryBeside(setlist, first.id, 1)).toEqual(ballad);
  expect(entryBeside(setlist, again.id, 1)).toEqual(closer);
  expect(entryBeside(setlist, again.id, -1)).toEqual(ballad);
  expect(entryBeside(setlist, closer.id, 1)).toBeUndefined();
});

test("the pieces beside an entry are found past notes", () => {
  const lists = setlists();
  const id = lists.create("Friday");
  lists.addPiece(id, "intro");
  lists.noteText(lists.addNote(id))!.insert(0, "Set 2");
  lists.addPiece(id, "ballad");
  lists.addPiece(id, "closer");
  const setlist = lists.get(id)!;
  const [intro, , ballad] = setlist.entries;

  expect(piecesBeside(setlist, intro.id)).toEqual(["ballad"]);
  expect(piecesBeside(setlist, ballad.id)).toEqual(["intro", "closer"]);
});

test("a note is listed by its first line", () => {
  expect(noteTitle("# Set **2**\n\n- Thank the venue")).toBe("Set 2");
  expect(noteTitle("- Thank the venue")).toBe("Thank the venue");
});

test("an entry moves any distance, either way", () => {
  const lists = setlists(new Y.Doc(), ["a", "b", "c", "d"]);
  const id = lists.create("Friday");
  for (const pieceId of ["a", "b", "c", "d"]) {
    lists.addPiece(id, pieceId);
  }
  lists.move(id, 0, 2);
  expect(shape(lists.get(id))).toEqual(["b", "c", "a", "d"]);
  lists.move(id, 3, 0);
  expect(shape(lists.get(id))).toEqual(["d", "b", "c", "a"]);
});

test("a piece put in another's place takes its entries in every setlist", () => {
  const lists = setlists(new Y.Doc(), [...library, "copy"]);
  const friday = lists.create("Friday");
  const saturday = lists.create("Saturday");
  lists.addPiece(friday, "copy");
  lists.addPiece(friday, "closer");
  lists.addPiece(saturday, "copy");

  lists.replacePiece("copy", "ballad");

  expect(shape(lists.get(friday))).toEqual(["ballad", "closer"]);
  expect(shape(lists.get(saturday))).toEqual(["ballad"]);
});
