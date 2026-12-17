import { generateRoomId } from "#viritura/crdt/roomId.ts";
import { inkRoomId } from "./ink.svelte.js";
import { Library, type Piece } from "./library.js";
import { catchUp } from "./room.js";
import { yourLibraryId } from "./your-library.js";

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

/** Your ensembles that have the piece, as this device last saw them. */
export async function ensemblesWith(pieceId: string): Promise<Ensemble[]> {
  const found = [];
  for (const ensemble of yourEnsembles()) {
    const library = new Library(ensemble.id, { local: true });
    await library.ready;
    if (library.piece(pieceId)) found.push(ensemble);
    await library.close();
  }
  return found;
}

/**
 * Takes a piece out of ensembles. The change reaches the server now if it
 * can, and otherwise the next time the ensemble opens.
 */
export async function removeFromEnsembles(
  pieceId: string,
  ensembles: Ensemble[],
) {
  for (const { id } of ensembles) {
    const library = new Library(id, { local: false });
    await library.ready;
    library.remove(pieceId);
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
 * Its pieces stay in your library.
 */
export async function leaveEnsemble(id: string) {
  const yours = new Library(yourLibraryId(), { local: true });
  await yours.ready;
  const you = yours.owner().id;
  await yours.close();
  const ensemble = new Library(id, { local: false });
  await ensemble.ready;
  ensemble.members.remove(you);
  await ensemble.close();
  forgetEnsemble(id);
}

/** Forgets an ensemble this device has left. */
export function forgetEnsemble(id: string) {
  localStorage.removeItem(ensembleKey(id));
}

function ensembleKey(id: string) {
  return `allaparte.ensemble.${id}`;
}
