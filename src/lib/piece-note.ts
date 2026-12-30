import type * as Y from "yjs";

/**
 * A piece's note, in Markdown, which everyone with the piece shares. It's
 * kept beside the ink, as Viritura's editor rewrites the score's document.
 */
export function pieceNote(inkDoc: Y.Doc): Y.Text {
  return inkDoc.getText("note");
}

export function hasNote(inkDoc: Y.Doc): boolean {
  return pieceNote(inkDoc).toString().trim() !== "";
}

/** Adds one copy of a piece's note to another copy's. */
export function copyNote(from: Y.Doc, to: Y.Doc) {
  const added = pieceNote(from).toString();
  const note = pieceNote(to);
  if (!hasNote(from) || added === note.toString()) return;
  note.insert(note.length, hasNote(to) ? `\n\n${added}` : added);
}
