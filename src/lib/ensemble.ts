import { generateRoomId } from "#viritura/crdt/roomId.ts";
import { Library } from "./library.js";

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

/** Forgets an ensemble this device has left. */
export function forgetEnsemble(id: string) {
  localStorage.removeItem(ensembleKey(id));
}

function ensembleKey(id: string) {
  return `allaparte.ensemble.${id}`;
}
