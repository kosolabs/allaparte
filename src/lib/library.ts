import { generateRoomId } from "#viritura/crdt/roomId.ts";
import type * as Y from "yjs";
import { docSubscriber } from "./doc-subscriber.js";
import { sameJson, type Json } from "./json.js";
import { Members } from "./members.js";
import { readMetadata, type Metadata } from "./metadata.js";
import { openingOf, type Opening } from "./opening.js";
import { partsOf } from "./parts-shown.js";
import { areVersions, revise, type Revision } from "./revision.js";
import { Room, withRoom, type RoomOptions } from "./room.js";
import { Setlists } from "./setlists.js";
import { addRemovedBars, readScore, renameScore, writeScore } from "./score.js";

export interface Piece extends Metadata {
  id: string;
  title: string;
  /** The names in its parts list. */
  parts?: string[];
  /**
   * In your library, the ensembles that have it, by ID, as last seen on
   * this device. Its documents sync while one does.
   */
  ensembles?: string[];
  opening?: Opening;
  hasNote?: boolean;
  /**
   * Its bars' IDs, if the file it came from has its own, to recognize
   * another version of it.
   */
  bars?: string[];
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

  /** A piece whose bars look like another version of `bars`, if any. */
  versionOf(bars: readonly string[]): Piece | undefined {
    return this.pieces.find(
      (piece) => piece.bars && areVersions(piece.bars, bars),
    );
  }

  /** Every name in the pieces' parts lists, in alphabetical order. */
  get repertoire(): string[] {
    const names = new Set(this.pieces.flatMap((piece) => piece.parts ?? []));
    return [...names].sort((a, b) => a.localeCompare(b));
  }

  /** Keeps what the library says about a piece current. */
  record(id: string, facts: Partial<Piece>) {
    recordPiece(this.#room.doc, id, facts);
  }

  /** How to open the piece's rooms. */
  roomsFor(id: string): RoomOptions {
    return {
      local: this.rooms.local && !this.#pieces.get(id)?.ensembles?.length,
    };
  }

  /** Puts a piece from your library in this ensemble, as the same document. */
  link({ id, ensembles: _, ...entry }: Piece) {
    this.#setChanged(id, entry);
  }

  /**
   * Keeps an ensemble's pieces in your library, as the same documents, and
   * notes which pieces the ensemble has. With no pieces, it notes that the
   * ensemble has none, as after leaving it.
   */
  track(ensemble: string, pieces: Piece[]) {
    const has = new Set(pieces.map(({ id }) => id));
    this.#room.doc.transact(() => {
      for (const { id, ensembles: _, ...entry } of pieces) {
        const ensembles = new Set(this.#pieces.get(id)?.ensembles);
        ensembles.add(ensemble);
        this.#setChanged(id, { ...entry, ensembles: [...ensembles].sort() });
      }
      for (const [id, piece] of [...this.#pieces]) {
        if (has.has(id) || !piece.ensembles?.includes(ensemble)) continue;
        const { ensembles, ...entry } = piece;
        const left = ensembles.filter((other) => other !== ensemble);
        this.#setChanged(
          id,
          left.length ? { ...entry, ensembles: left } : entry,
        );
      }
    });
  }

  #setChanged(id: string, entry: Omit<Piece, "id">) {
    if (JSON.stringify(this.#pieces.get(id)) !== JSON.stringify(entry)) {
      this.#pieces.set(id, entry);
    }
  }

  /** Retitles the piece in its score, for every library. */
  async rename(id: string, title: string) {
    await withRoom(id, this.roomsFor(id), (score) => renameScore(score, title));
    const piece = this.#pieces.get(id);
    if (piece) this.#pieces.set(id, { ...piece, title });
  }

  async add(mnx: Json, fallbackTitle: string, bars?: string[]) {
    const id = generateRoomId();
    const room = new Room(id, this.rooms);
    await room.ready;
    writeScore(room.doc, mnx);
    await room.close();

    this.#describe(id, mnx, fallbackTitle, bars);
  }

  /**
   * Replaces a piece's score with a new version of it, if `confirm` agrees
   * once it knows what changes. An identical one changes nothing, unasked.
   */
  async update(
    id: string,
    mnx: Json,
    confirm: (revision: Revision) => Promise<boolean>,
    bars?: string[],
  ) {
    await withRoom(id, this.roomsFor(id), async (score) => {
      const current = readScore(score);
      if (!current) throw new Error("The piece couldn't be loaded.");
      const revision = revise(current, mnx);
      if (sameJson(current, revision.mnx) || !(await confirm(revision))) return;
      score.transact(() => {
        writeScore(score, revision.mnx);
        addRemovedBars(score, revision.removedBars);
      });
      this.#describe(id, mnx, this.#pieces.get(id)!.title, bars);
    });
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

  #describe(id: string, mnx: Json, fallbackTitle: string, bars?: string[]) {
    const { ensembles, hasNote } = this.#pieces.get(id) ?? {};
    this.#pieces.set(id, {
      title: fallbackTitle,
      ...scoreFacts(mnx),
      ...(ensembles && { ensembles }),
      ...(hasNote && { hasNote }),
      ...(bars && { bars }),
    });
  }

  get #about() {
    return this.#room.doc.getMap<string>("about");
  }

  get #pieces() {
    return piecesOf(this.#room.doc);
  }
}

/**
 * What a library copies from a piece's score, to list it without opening the
 * score. Other libraries with the piece may have changed it.
 */
export function scoreFacts(mnx: Json): Partial<Piece> {
  const { title, composer, arranger } = readMetadata(mnx);
  return {
    ...(title && { title }),
    composer,
    arranger,
    parts: partsOf(mnx).map((part) => part.name),
    opening: openingOf(mnx),
  };
}

/** Updates a piece in a library document, answering whether it changed. */
export function recordPiece(
  doc: Y.Doc,
  id: string,
  facts: Partial<Piece>,
): boolean {
  const pieces = piecesOf(doc);
  const piece = pieces.get(id);
  if (!piece) return false;
  const current = { ...piece, ...facts };
  if (sameJson(piece, current)) return false;
  pieces.set(id, current);
  return true;
}

/** The pieces in a library document, by ID. */
export function piecesOf(doc: Y.Doc) {
  return doc.getMap<Omit<Piece, "id">>("pieces");
}
