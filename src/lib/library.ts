import { generateRoomId } from "#viritura/crdt/roomId.ts";
import { docSubscriber } from "./doc-subscriber.js";
import type { Json } from "./json.js";
import { Members } from "./members.js";
import { readMetadata, type Metadata } from "./metadata.js";
import { revise, type Revision } from "./revision.js";
import { Room } from "./room.js";
import { Setlists } from "./setlists.js";
import { addRemovedBars, readScore, writeScore } from "./score.js";

export interface Piece extends Metadata {
  id: string;
  title: string;
}

export class Library {
  readonly members: Members;
  readonly setlists: Setlists;
  readonly #ensembleId: string;
  readonly #room: Room;
  readonly #subscribe: () => void;

  constructor(ensembleId: string) {
    this.#ensembleId = ensembleId;
    this.#room = new Room(ensembleId);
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

  async add(mnx: Json, fallbackTitle: string) {
    const id = generateRoomId();
    await register(this.#ensembleId, id);

    const room = new Room(id);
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
    const room = new Room(id);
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
    });
  }

  get #pieces() {
    return this.#room.doc.getMap<Metadata & { title: string }>("pieces");
  }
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
