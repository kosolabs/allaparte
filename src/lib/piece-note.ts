import type * as Y from "yjs";

/**
 * A piece's note, in Markdown, which everyone with the piece shares. It's
 * kept beside the ink, as Viritura's editor rewrites the score's document.
 */
export function readNote(inkDoc: Y.Doc): string {
  return about(inkDoc).get("note") ?? "";
}

export function writeNote(inkDoc: Y.Doc, note: string) {
  if (note) about(inkDoc).set("note", note);
  else about(inkDoc).delete("note");
}

/** Adds one copy of a piece's note to another copy's. */
export function copyNote(from: Y.Doc, to: Y.Doc) {
  const notes = new Set([readNote(to), readNote(from)].filter(Boolean));
  writeNote(to, [...notes].join("\n\n"));
}

function about(inkDoc: Y.Doc) {
  return inkDoc.getMap<string>("about");
}
