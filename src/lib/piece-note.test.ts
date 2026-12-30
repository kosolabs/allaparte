import { expect, test } from "vitest";
import * as Y from "yjs";
import { copyNote, pieceNote } from "./piece-note.js";

function noted(note: string) {
  const doc = new Y.Doc();
  pieceNote(doc).insert(0, note);
  return doc;
}

test("merging two copies of a piece keeps both their notes", () => {
  const kept = noted("Fix bar 12");
  copyNote(noted("Ask about the ending"), kept);
  expect(pieceNote(kept).toString()).toBe("Fix bar 12\n\nAsk about the ending");
});

test("merging copies with the same note keeps it once", () => {
  const kept = noted("Fix bar 12");
  copyNote(noted("Fix bar 12"), kept);
  expect(pieceNote(kept).toString()).toBe("Fix bar 12");
});
