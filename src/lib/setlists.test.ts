import { expect, test } from "vitest";
import * as Y from "yjs";
import { nextPiece, Setlists, type Setlist } from "./setlists.js";

const library = ["intro", "ballad", "closer"];

function setlists(doc = new Y.Doc(), pieces = library) {
  return new Setlists(doc, (id) => pieces.includes(id));
}

function shape(setlist: Setlist | undefined) {
  return setlist?.entries.map((entry) =>
    entry.type === "piece"
      ? `${entry.pieceId}${entry.note ? ` (${entry.note})` : ""}`
      : `— ${entry.note ?? ""}`,
  );
}

test("a setlist keeps pieces and breaks in the order they're arranged", () => {
  const lists = setlists();
  const id = lists.create("Friday");
  lists.add(id, { type: "piece", pieceId: "intro" });
  lists.add(id, { type: "break", note: "Set 2" });
  lists.add(id, { type: "piece", pieceId: "ballad" });
  lists.add(id, { type: "piece", pieceId: "closer" });

  const [, , ballad, closer] = lists.get(id)!.entries;
  lists.move(id, 3, 2);
  lists.setNote(id, ballad.id, "capo 2");
  expect(shape(lists.get(id))).toEqual([
    "intro",
    "— Set 2",
    "closer",
    "ballad (capo 2)",
  ]);

  lists.setNote(id, ballad.id, "");
  lists.removeEntry(id, closer.id);
  expect(shape(lists.get(id))).toEqual(["intro", "— Set 2", "ballad"]);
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
  lists.add(id, { type: "piece", pieceId: "intro" });
  lists.add(id, { type: "piece", pieceId: "ballad" });
  lists.add(id, { type: "piece", pieceId: "closer" });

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

  setlists(ipad).add(id, { type: "piece", pieceId: "intro" });
  setlists(phone).add(id, { type: "piece", pieceId: "closer" });
  Y.applyUpdate(phone, Y.encodeStateAsUpdate(ipad));
  Y.applyUpdate(ipad, Y.encodeStateAsUpdate(phone));

  expect(shape(setlists(ipad).get(id))?.sort()).toEqual(["closer", "intro"]);
  expect(shape(setlists(phone).get(id))).toEqual(shape(setlists(ipad).get(id)));
});

test("a piece in a setlist twice leads on to what follows each", () => {
  const lists = setlists();
  const id = lists.create("Friday");
  for (const pieceId of ["intro", "ballad", "intro", "closer"]) {
    lists.add(id, { type: "piece", pieceId });
  }
  const setlist = lists.get(id)!;
  const [first, , again] = setlist.entries;

  expect(nextPiece(setlist, first.id)).toMatchObject({ pieceId: "ballad" });
  expect(nextPiece(setlist, again.id)).toMatchObject({ pieceId: "closer" });
});

test("the next piece skips set breaks", () => {
  const lists = setlists();
  const id = lists.create("Friday");
  lists.add(id, { type: "piece", pieceId: "intro" });
  lists.add(id, { type: "break" });
  lists.add(id, { type: "piece", pieceId: "ballad" });
  const setlist = lists.get(id)!;

  const [intro, , ballad] = setlist.entries;

  expect(nextPiece(setlist, intro.id)).toMatchObject({ pieceId: "ballad" });
  expect(nextPiece(setlist, ballad.id)).toBeUndefined();
});

test("an entry moves any distance, either way", () => {
  const lists = setlists(new Y.Doc(), ["a", "b", "c", "d"]);
  const id = lists.create("Friday");
  for (const pieceId of ["a", "b", "c", "d"]) {
    lists.add(id, { type: "piece", pieceId });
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
  lists.add(friday, { type: "piece", pieceId: "copy", note: "capo 2" });
  lists.add(friday, { type: "piece", pieceId: "closer" });
  lists.add(saturday, { type: "piece", pieceId: "copy" });

  lists.replacePiece("copy", "ballad");

  expect(shape(lists.get(friday))).toEqual(["ballad (capo 2)", "closer"]);
  expect(shape(lists.get(saturday))).toEqual(["ballad"]);
});
