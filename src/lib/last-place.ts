/** Where a musician last was in an ensemble on this device. */
export interface Place {
  pieceId: string;
  /** The setlist the piece was opened from. */
  setlistId?: string;
}

const key = (ensemble: string) => `allaparte.place.${ensemble}`;

export function lastPlace(ensemble: string): Place | undefined {
  return JSON.parse(localStorage.getItem(key(ensemble)) ?? "null") ?? undefined;
}

export function rememberPlace(ensemble: string, place: Place) {
  localStorage.setItem(key(ensemble), JSON.stringify(place));
}
