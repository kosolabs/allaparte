import { generateRoomId } from "#viritura/crdt/roomId.ts";
import type * as Y from "yjs";
import { docSubscriber } from "./doc-subscriber.js";
import type { Json } from "./json.js";
import { Members } from "./members.js";
import { readMetadata, type Metadata } from "./metadata.js";
import { partsOf } from "./parts-shown.js";
import { revise, type Revision } from "./revision.js";
import { Room, type RoomOptions } from "./room.js";
import { Setlists } from "./setlists.js";
import { addRemovedBars, readScore, renameScore, writeScore } from "./score.js";

export interface Piece extends Metadata {
  id: string;
  title: string;
  /** The names in its parts list, since it was last imported or opened. */
  parts?: string[];
  /** In one of your ensembles, so its documents sync. */
  shared?: boolean;
}

export class Library {
  readonly members: Members;
  readonly setlists: Setlists;
  /** How to open its pieces' rooms. */
  readonly rooms: RoomOptions;
  readonly #room: Room;
  readonly #subscribe: () => void;

  constructor(id: string, rooms: RoomOptions) {
    this.rooms = rooms;
    this.#room = new Room(id, rooms);
    this.#subscribe = docSubscriber(this.#room.doc);
    this.members = new Members(this.#room.doc);
    this.setlists = new Setlists(this.#room.doc, (id) => this.#pieces.has(id));
  }

  get ready() {
    return this.#room.ready;
  }

  /** An ensemble's name, which everyone in it sees. */
  get name(): string | undefined {
    this.#subscribe();
    return this.#about.get("name");
  }

  set name(name: string) {
    this.#about.set("name", name);
  }

  piece(id: string): Piece | undefined {
    this.#subscribe();
    const piece = this.#pieces.get(id);
    return piece && { id, ...piece };
  }

  get pieces(): Piece[] {
    this.#subscribe();
    return Array.from(this.#pieces, ([id, piece]) => ({ id, ...piece })).sort(
      (a, b) => a.title.localeCompare(b.title),
    );
  }

  /** Every name in the pieces' parts lists, in alphabetical order. */
  get repertoire(): string[] {
    const names = new Set(this.pieces.flatMap((piece) => piece.parts ?? []));
    return [...names].sort((a, b) => a.localeCompare(b));
  }

  /**
   * Keeps the piece's title and part names current with its score, which
   * other libraries with the piece may have changed.
   */
  recordScore(id: string, mnx: Json) {
    const piece = this.#pieces.get(id);
    if (!piece) return;
    const title = readMetadata(mnx).title ?? piece.title;
    const parts = partsOf(mnx).map((part) => part.name);
    if (
      title === piece.title &&
      JSON.stringify(piece.parts) === JSON.stringify(parts)
    ) {
      return;
    }
    this.#pieces.set(id, { ...piece, title, parts });
  }

  /** How to open the piece's rooms. */
  roomsFor(id: string): RoomOptions {
    return { local: this.rooms.local && !this.#pieces.get(id)?.shared };
  }

  /**
   * Puts a piece from another library in this one, as the same document.
   * Your library marks it shared, since an ensemble has it.
   */
  link({ id, shared: _, ...entry }: Piece) {
    const linked = this.rooms.local ? { ...entry, shared: true } : entry;
    if (JSON.stringify(this.#pieces.get(id)) !== JSON.stringify(linked)) {
      this.#pieces.set(id, linked);
    }
  }

  /** Retitles the piece in its score, open in `score`, for every library. */
  rename(id: string, score: Y.Doc, title: string) {
    renameScore(score, title);
    const piece = this.#pieces.get(id);
    if (piece) this.#pieces.set(id, { ...piece, title });
  }

  async add(mnx: Json, fallbackTitle: string) {
    const id = generateRoomId();
    const room = new Room(id, this.rooms);
    await room.ready;
    writeScore(room.doc, mnx);
    await room.close();

    this.#describe(id, mnx, fallbackTitle);
  }

  /**
   * Replaces a piece's score with a new version of it, if `confirm` agrees
   * once it knows what changes.
   */
  async update(
    id: string,
    mnx: Json,
    confirm: (revision: Revision) => Promise<boolean>,
  ) {
    const room = new Room(id, this.roomsFor(id));
    try {
      await room.ready;
      const current = readScore(room.doc);
      if (!current) throw new Error("The piece couldn't be loaded.");
      const revision = revise(current, mnx);
      if (!(await confirm(revision))) return;
      room.doc.transact(() => {
        writeScore(room.doc, revision.mnx);
        addRemovedBars(room.doc, revision.removedBars);
      });
      this.#describe(id, mnx, this.#pieces.get(id)!.title);
    } finally {
      await room.close();
    }
  }

  /**
   * Whoever the library belongs to: their member ID, made the first time
   * it's asked for, and their name once they've given it. It's kept in the
   * library, so a copy of the library on another device is the same
   * musician.
   */
  owner(): { id: string; name?: string } {
    const owner = this.#room.doc.getMap<string>("owner");
    let id = owner.get("id");
    if (!id) {
      id = generateRoomId();
      owner.set("id", id);
    }
    return { id, name: owner.get("name") };
  }

  nameOwner(name: string) {
    this.#room.doc.getMap<string>("owner").set("name", name);
  }

  /** Takes a piece out of the library. Its score document stays stored. */
  remove(id: string) {
    this.#pieces.delete(id);
  }

  close() {
    return this.#room.close();
  }

  #describe(id: string, mnx: Json, fallbackTitle: string) {
    const { title, composer, arranger } = readMetadata(mnx);
    this.#pieces.set(id, {
      title: title ?? fallbackTitle,
      ...(composer && { composer }),
      ...(arranger && { arranger }),
      parts: partsOf(mnx).map((part) => part.name),
      ...(this.#pieces.get(id)?.shared && { shared: true }),
    });
  }

  get #about() {
    return this.#room.doc.getMap<string>("about");
  }

  get #pieces() {
    return piecesOf(this.#room.doc);
  }
}

/** The pieces in a library document, by ID. */
export function piecesOf(doc: Y.Doc) {
  return doc.getMap<Omit<Piece, "id">>("pieces");
}
