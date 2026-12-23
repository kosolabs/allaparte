import { generateRoomId } from "#viritura/crdt/roomId.ts";
import { inkRoomId } from "./ink.svelte.js";
import { Library, type Piece } from "./library.js";
import { catchUp } from "./room.js";

/** An ensemble this device has joined. */
export interface Ensemble {
  id: string;
  name: string;
}

/** The ensembles this device has joined, by name. */
export function yourEnsembles(): Ensemble[] {
  return Object.keys(localStorage)
    .filter((key) => key.startsWith(ensembleKey("")))
    .map((key) => ({
      id: key.slice(ensembleKey("").length),
      name: JSON.parse(localStorage.getItem(key)!).name,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** The name the device last saw the ensemble under. */
export function storedName(id: string): string | undefined {
  const stored = localStorage.getItem(ensembleKey(id));
  return stored ? JSON.parse(stored).name : undefined;
}

/** Starts an ensemble with this name, which its creator joins on opening. */
export async function createEnsemble(name: string): Promise<string> {
  const id = generateRoomId();
  const library = new Library(id, { local: false });
  await library.ready;
  library.name = name;
  await library.close();
  rememberEnsemble({ id, name });
  return id;
}

export function rememberEnsemble({ id, name }: Ensemble) {
  localStorage.setItem(ensembleKey(id), JSON.stringify({ name }));
}

/** The ensembles of yours that have the piece, as this device last saw them. */
export function ensemblesWith(piece?: Piece): Ensemble[] {
  return yourEnsembles().filter(({ id }) => piece?.ensembles?.includes(id));
}

/**
 * Takes a piece out of ensembles. The change reaches the server now if it
 * can, and otherwise the next time the ensemble opens.
 */
export async function removeFromEnsembles(
  pieceId: string,
  ensembles: Ensemble[],
) {
  await changeEach(ensembles, (library) => library.remove(pieceId));
}

/**
 * Tells ensembles that aren't open whether a piece has a note, which would
 * otherwise tell your library what they last knew.
 */
export async function recordNoteIn(
  pieceId: string,
  ensembles: Ensemble[],
  hasNote: boolean,
) {
  await changeEach(ensembles, (library) =>
    library.record(pieceId, { hasNote }),
  );
}

async function changeEach(
  ensembles: Ensemble[],
  change: (library: Library) => void,
) {
  for (const { id } of ensembles) {
    const library = new Library(id, { local: false });
    await library.ready;
    change(library);
    await library.close();
  }
}

/**
 * Adds a piece from your library to an ensemble, sending its score and ink
 * to the server so the ensemble's other devices can fetch them.
 */
export async function share(piece: Piece, ensemble: Library) {
  ensemble.link(piece);
  for (const room of [piece.id, inkRoomId(piece.id)]) {
    (await catchUp(room)).destroy();
  }
}

/**
 * Takes you out of an ensemble's members and forgets it on this device.
 * Its pieces stay in your library. `open` is the ensemble, if it's open.
 */
export async function leaveEnsemble(
  yours: Library,
  id: string,
  open?: Library,
) {
  yours.track(id, []);
  const ensemble = open ?? new Library(id, { local: false });
  await ensemble.ready;
  ensemble.members.remove(yours.owner().id);
  if (!open) await ensemble.close();
  forgetEnsemble(id);
}

/** Forgets an ensemble this device has left. */
export function forgetEnsemble(id: string) {
  localStorage.removeItem(ensembleKey(id));
}

function ensembleKey(id: string) {
  return `allaparte.ensemble.${id}`;
}
