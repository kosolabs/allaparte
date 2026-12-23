import { createHttpSnapshotClient } from "#viritura/crdt/snapshotClient.ts";
import { IndexeddbPersistence } from "y-indexeddb";
import { SvelteSet } from "svelte/reactivity";
import { WebrtcProvider } from "y-webrtc";
import * as Y from "yjs";
import { exchangeSnapshots } from "./exchange-snapshots.js";
import { serverUrl } from "./server-url.js";

const UPLOAD_DELAY_MS = 1000;
const STORE_PREFIX = "room/";
const ICE_SERVERS = [
  { urls: "stun:stun.cloudflare.com:3478" },
  { urls: "stun:stun.l.google.com:19302" },
];
/** The rooms with a copy on the device. */
const stored = new SvelteSet<string>();
/** The rooms open in this page, which y-webrtc allows only once each. */
const opened = new Map<string, Room>();

export interface RoomOptions {
  /** Kept on this device only, never reaching the server or other devices. */
  local: boolean;
}

/**
 * A document shared with everyone who opens the same room: kept on the
 * device, caught up through the server, and edited live peer to peer.
 */
export class Room {
  readonly doc = new Y.Doc();
  /** Resolves once there is something to show, or nothing to wait for. */
  readonly ready: Promise<void>;
  readonly #id: string;
  readonly #snapshots;
  #provider?: WebrtcProvider;
  #uploadTimer?: ReturnType<typeof setTimeout>;
  #closed = false;

  constructor(id: string, { local }: RoomOptions) {
    this.#id = id;
    this.#snapshots = snapshotClient(id);
    this.ready = local ? this.#openLocal(id) : this.#open(id);
    opened.set(id, this);
  }

  async close() {
    this.#closed = true;
    if (opened.get(this.#id) === this) opened.delete(this.#id);
    this.#provider?.destroy();
    removeEventListener("online", this.#exchange);
    if (this.#uploadTimer) {
      clearTimeout(this.#uploadTimer);
      await this.#exchange();
    }
    this.doc.destroy();
  }

  async #openLocal(id: string) {
    await new IndexeddbPersistence(storeName(id), this.doc).whenSynced;
    if (!noteIfStored(id, this.doc)) {
      this.doc.once("update", () => noteIfStored(id, this.doc));
    }
  }

  async #open(id: string) {
    await new IndexeddbPersistence(storeName(id), this.doc).whenSynced;
    const onDevice = noteIfStored(id, this.doc);
    const exchanged = this.#exchange();
    if (!onDevice) await exchanged;
    if (this.#closed) return;

    this.#dropHostClaims();
    this.doc.on("update", this.#scheduleUpload);
    addEventListener("online", this.#exchange);
    this.#provider = new WebrtcProvider(`viritura.live.${id}`, this.doc, {
      signaling: [`${serverUrl().replace(/^http/, "ws")}/live/signal`],
      peerOpts: { config: { iceServers: ICE_SERVERS } },
    });
  }

  /** An editor's claim to host the room would lock out later editors. */
  #dropHostClaims() {
    const meta = this.doc.getMap("_meta");
    const drop = () => {
      if (meta.has("hostClientId")) meta.delete("hostClientId");
    };
    meta.observe(drop);
    drop();
  }

  #scheduleUpload = (
    _update: Uint8Array,
    _origin: unknown,
    _doc: Y.Doc,
    transaction: Y.Transaction,
  ) => {
    if (!transaction.local) return;
    clearTimeout(this.#uploadTimer);
    this.#uploadTimer = setTimeout(this.#exchange, UPLOAD_DELAY_MS);
  };

  #exchange = async () => {
    this.#uploadTimer = undefined;
    try {
      await exchangeSnapshots(this.doc, this.#snapshots);
      noteIfStored(this.#id, this.doc);
    } catch (cause) {
      console.warn("Couldn't reach the server; will retry later", cause);
    }
  };
}

/** Works on a room's document, in the room already open if there is one. */
export async function withRoom<T>(
  id: string,
  options: RoomOptions,
  use: (doc: Y.Doc) => T | Promise<T>,
): Promise<T> {
  const open = opened.get(id);
  if (open) {
    await open.ready;
    return use(open.doc);
  }
  const room = new Room(id, options);
  try {
    await room.ready;
    return await use(room.doc);
  } finally {
    await room.close();
  }
}

/**
 * Catches the device's copy of a room up with the server's, and the
 * server's with any changes made on the device, without joining the room
 * live. Returns the device's copy, caught up if the server could be reached.
 */
export async function catchUp(id: string): Promise<Y.Doc> {
  const doc = new Y.Doc();
  const persistence = new IndexeddbPersistence(storeName(id), doc);
  await persistence.whenSynced;
  try {
    await exchangeSnapshots(doc, snapshotClient(id));
  } catch (cause) {
    console.warn(`Couldn't catch up room ${id}`, cause);
  }
  noteIfStored(id, doc);
  await persistence.destroy();
  return doc;
}

/** The device's copy of a room, as it is, without reaching the server. */
export async function deviceCopy(id: string): Promise<Y.Doc> {
  const doc = new Y.Doc();
  const persistence = new IndexeddbPersistence(storeName(id), doc);
  await persistence.whenSynced;
  await persistence.destroy();
  return doc;
}

/** Whether the device has a copy of the room, so it opens offline. */
export function isOnDevice(id: string): boolean {
  return stored.has(id);
}

/** Finds the rooms stored on the device before the app opened. */
export async function findRoomsOnDevice() {
  for (const { name } of await indexedDB.databases()) {
    if (name?.startsWith(STORE_PREFIX) && (await hasContent(name))) {
      stored.add(name.slice(STORE_PREFIX.length));
    }
  }
}

function noteIfStored(id: string, doc: Y.Doc): boolean {
  const onDevice = doc.store.clients.size > 0;
  if (onDevice) stored.add(id);
  return onDevice;
}

/**
 * Whether a store kept by y-indexeddb holds any of the document. It stores
 * an update as soon as it opens, even for an empty document.
 */
function hasContent(name: string): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open(name);
    opening.onerror = () => reject(opening.error);
    opening.onsuccess = () => {
      const db = opening.result;
      const reading = db
        .transaction("updates")
        .objectStore("updates")
        .openCursor();
      reading.onerror = () => reject(reading.error);
      reading.onsuccess = () => {
        const cursor = reading.result;
        if (cursor && Y.decodeUpdate(cursor.value).structs.length === 0) {
          cursor.continue();
          return;
        }
        resolve(cursor !== null);
        db.close();
      };
    };
  });
}

function storeName(id: string) {
  return STORE_PREFIX + id;
}

function snapshotClient(id: string) {
  return createHttpSnapshotClient(`${serverUrl()}/live/room/${id}/snapshot`);
}
