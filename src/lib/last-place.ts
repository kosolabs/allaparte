import type { SetlistPlace } from "./setlists.js";

/** Where a musician last was in an ensemble on this device. */
export interface Place {
  /** The piece, unless it was a set break. */
  pieceId?: string;
  /** Where in a setlist it was, if one was open. */
  setlist?: SetlistPlace;
}

const key = (ensemble: string) => `allaparte.place.${ensemble}`;

export function lastPlace(ensemble: string): Place | undefined {
  return JSON.parse(localStorage.getItem(key(ensemble)) ?? "null") ?? undefined;
}

export function rememberPlace(ensemble: string, place: Place) {
  localStorage.setItem(key(ensemble), JSON.stringify(place));
}
