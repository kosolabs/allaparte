import { generateRoomId } from "#viritura/crdt/roomId.ts";
import * as Y from "yjs";
import { docSubscriber } from "./doc-subscriber.js";

export type Entry =
  | { id: string; type: "piece"; pieceId: string }
  | {
      id: string;
      type: "note";
      /** Markdown, shown as a page of its own. */
      note: string;
    };

export interface Setlist {
  id: string;
  name: string;
  entries: Entry[];
}

/** An entry's place in a setlist, which a piece can hold several of. */
export interface SetlistPlace {
  setlistId: string;
  entryId: string;
}

/** An entry as stored, with a note's text kept apart, to be edited live. */
type StoredEntry =
  { id: string; type: "piece"; pieceId: string } | { id: string; type: "note" };

/**
 * The ensemble's shared setlists, kept in its library document. An entry
 * whose piece was deleted from the library drops out of its setlist.
 */
export class Setlists {
  readonly #doc: Y.Doc;
  readonly #subscribe: () => void;
  readonly #hasPiece: (pieceId: string) => boolean;

  constructor(doc: Y.Doc, hasPiece: (pieceId: string) => boolean) {
    this.#doc = doc;
    this.#subscribe = docSubscriber(doc);
    this.#hasPiece = hasPiece;
  }

  get all(): { id: string; name: string }[] {
    this.#subscribe();
    return Array.from(this.#setlists, ([id, setlist]) => ({
      id,
      name: setlist.get("name") as string,
    })).sort((a, b) => a.name.localeCompare(b.name));
  }

  get(id: string): Setlist | undefined {
    this.#subscribe();
    const setlist = this.#setlists.get(id);
    if (!setlist) return undefined;
    const entries = this.#entries(id)
      .toArray()
      .filter((entry) => entry.type === "note" || this.#hasPiece(entry.pieceId))
      .map((entry) =>
        entry.type === "note"
          ? { ...entry, note: this.#notes.get(entry.id)?.toString() ?? "" }
          : entry,
      );
    return { id, name: setlist.get("name") as string, entries };
  }

  entry({ setlistId, entryId }: SetlistPlace): Entry | undefined {
    return this.get(setlistId)?.entries.find(({ id }) => id === entryId);
  }

  create(name: string): string {
    const id = generateRoomId();
    const setlist = new Y.Map<unknown>();
    setlist.set("name", name);
    setlist.set("entries", new Y.Array<StoredEntry>());
    this.#setlists.set(id, setlist);
    return id;
  }

  rename(id: string, name: string) {
    this.#setlists.get(id)?.set("name", name);
  }

  remove(id: string) {
    this.#doc.transact(() => {
      for (const entry of this.#entries(id)) this.#notes.delete(entry.id);
      this.#setlists.delete(id);
    });
  }

  addPiece(id: string, pieceId: string) {
    this.#entries(id).push([{ id: generateRoomId(), type: "piece", pieceId }]);
  }

  /** Adds an empty note, to be written in its text. */
  addNote(id: string): string {
    const entryId = generateRoomId();
    this.#doc.transact(() => {
      this.#notes.set(entryId, new Y.Text());
      this.#entries(id).push([{ id: entryId, type: "note" }]);
    });
    return entryId;
  }

  /** A note's Markdown, to edit along with everyone else. */
  noteText(entryId: string): Y.Text | undefined {
    this.#subscribe();
    return this.#notes.get(entryId);
  }

  /** Moves the entry shown at one index to another, among those shown. */
  move(id: string, from: number, to: number) {
    const shown = this.get(id)?.entries ?? [];
    const moved = shown[from];
    const past = shown[to];
    if (!moved || !past || from === to) return;
    const entries = this.#entries(id);
    this.#doc.transact(() => {
      const index = indexOf(entries, moved.id);
      const entry = entries.get(index);
      entries.delete(index);
      const target = indexOf(entries, past.id) + (to > from ? 1 : 0);
      entries.insert(target, [entry]);
    });
  }

  removeEntry(id: string, entryId: string) {
    const entries = this.#entries(id);
    const index = indexOf(entries, entryId);
    if (index < 0) return;
    this.#doc.transact(() => {
      entries.delete(index);
      this.#notes.delete(entryId);
    });
  }

  /** Puts one piece in place of another, in every setlist. */
  replacePiece(pieceId: string, by: string) {
    this.#doc.transact(() => {
      for (const id of this.#setlists.keys()) {
        for (const entry of this.#entries(id).toArray()) {
          if (entry.type === "piece" && entry.pieceId === pieceId) {
            this.#replace(id, entry.id, () => ({ ...entry, pieceId: by }));
          }
        }
      }
    });
  }

  #replace(
    id: string,
    entryId: string,
    change: (entry: StoredEntry) => StoredEntry,
  ) {
    const entries = this.#entries(id);
    this.#doc.transact(() => {
      const index = indexOf(entries, entryId);
      if (index < 0) return;
      const entry = change(entries.get(index));
      entries.delete(index);
      entries.insert(index, [entry]);
    });
  }

  #entries(id: string) {
    return this.#setlists.get(id)!.get("entries") as Y.Array<StoredEntry>;
  }

  get #notes() {
    return this.#doc.getMap<Y.Text>("notes");
  }

  get #setlists() {
    return this.#doc.getMap<Y.Map<unknown>>("setlists");
  }
}

function indexOf(entries: Y.Array<StoredEntry>, entryId: string) {
  return entries.toArray().findIndex((entry) => entry.id === entryId);
}

/** The entry before (-1) or after (1) another in a setlist. */
export function entryBeside(setlist: Setlist, entryId: string, by: 1 | -1) {
  const index = setlist.entries.findIndex(({ id }) => id === entryId);
  return index < 0 ? undefined : setlist.entries[index + by];
}

/** The pieces played before and after an entry, past any notes between. */
export function piecesBeside({ entries }: Setlist, entryId: string): string[] {
  const index = entries.findIndex(({ id }) => id === entryId);
  if (index < 0) return [];
  const isPiece = (entry: Entry) => entry.type === "piece";
  return [
    entries.slice(0, index).findLast(isPiece),
    entries.slice(index + 1).find(isPiece),
  ].flatMap((entry) => (entry ? [entry.pieceId] : []));
}

/** What to call a note in a list: its Markdown's first line, unmarked. */
export function noteTitle(note: string): string {
  const [first] = note.trim().split("\n");
  return first.replace(/^[#>*+\s-]+|[*_`]/g, "").trim() || "Note";
}
