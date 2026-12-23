import type * as Y from "yjs";
import { yourEnsembles } from "./ensemble.js";
import { inkRoomId } from "./ink.svelte.js";
import { piecesOf, recordPiece, scoreFacts, type Piece } from "./library.js";
import { readNote } from "./piece-note.js";
import { catchUp, findRoomsOnDevice, withRoom } from "./room.js";
import { readScore } from "./score.js";
import { yourLibraryId } from "./your-library.js";

/**
 * Keeps every piece of every ensemble on the device, so each opens offline:
 * now, and whenever the device reconnects or the app is shown again. What
 * the libraries say about each is brought up to date with it.
 */
export function keepMusicDownloaded() {
  let downloading: Promise<void> | undefined;
  const refresh = () => {
    if (!navigator.onLine) return;
    downloading ??= downloadMusic()
      .catch((cause) => console.warn("Couldn't download the music", cause))
      .finally(() => (downloading = undefined));
  };
  findRoomsOnDevice().then(refresh);
  addEventListener("online", refresh);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") refresh();
  });
}

async function downloadMusic() {
  for (const ensemble of yourEnsembles()) {
    const library = await catchUp(ensemble.id);
    const downloaded = new Map<string, Partial<Piece>>();
    for (const id of piecesOf(library).keys()) {
      const mnx = readScore(await catchUp(id));
      const hasNote = readNote(await catchUp(inkRoomId(id))) !== "";
      if (mnx) downloaded.set(id, { ...scoreFacts(mnx), hasNote });
    }
    if (recordAll(library, downloaded)) {
      await withRoom(ensemble.id, { local: false }, (doc) =>
        recordAll(doc, downloaded),
      );
    }
    await withRoom(yourLibraryId(), { local: true }, (doc) =>
      recordAll(doc, downloaded),
    );
  }
}

/** Answers whether anything in the library document changed. */
function recordAll(library: Y.Doc, pieces: Map<string, Partial<Piece>>) {
  return library.transact(() =>
    [...pieces]
      .map(([id, facts]) => recordPiece(library, id, facts))
      .includes(true),
  );
}
