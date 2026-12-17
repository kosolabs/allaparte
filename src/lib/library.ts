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
}

export class Library {
  readonly members: Members;
  readonly setlists: Setlists;
  /** How to open its pieces' rooms. */
  readonly rooms: RoomOptions;
  readonly #ensembleId: string;
  readonly #room: Room;
  readonly #subscribe: () => void;

  constructor(ensembleId: string, rooms: RoomOptions) {
    this.#ensembleId = ensembleId;
    this.rooms = rooms;
    this.#room = new Room(ensembleId, rooms);
    this.#subscribe = docSubscriber(this.#room.doc);
    this.members = new Members(this.#room.doc);
    this.setlists = new Setlists(this.#room.doc, (id) => this.#pieces.has(id));
  }

  get ready() {
    return this.#room.ready;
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

  /** Retitles the piece in its score, open in `score`, for every library. */
  rename(id: string, score: Y.Doc, title: string) {
    renameScore(score, title);
    const piece = this.#pieces.get(id);
    if (piece) this.#pieces.set(id, { ...piece, title });
  }

  async add(mnx: Json, fallbackTitle: string) {
    const id = generateRoomId();
    if (!this.rooms.local) await register(this.#ensembleId, id);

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
    const room = new Room(id, this.rooms);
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
   * The member ID of whoever the library belongs to, made the first time
   * it's asked for. It's kept in the library, so a copy of the library on
   * another device is the same musician.
   */
  ownerId(): string {
    const owner = this.#room.doc.getMap<string>("owner");
    let id = owner.get("id");
    if (!id) {
      id = generateRoomId();
      owner.set("id", id);
    }
    return id;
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
    });
  }

  get #pieces() {
    return piecesOf(this.#room.doc);
  }
}

/** The pieces in a library document, by ID. */
export function piecesOf(doc: Y.Doc) {
  return doc.getMap<Omit<Piece, "id">>("pieces");
}

async function register(ensembleId: string, pieceId: string) {
  const response = await fetch(
    `/api/ensembles/${ensembleId}/pieces/${pieceId}`,
    {
      method: "PUT",
    },
  );
  if (!response.ok) throw new Error("The server didn't accept the piece.");
}
