import { generateRoomId } from "#viritura/crdt/roomId.ts";

export const YOUR_LIBRARY_NAME = "Your library";

const KEY = "allaparte.library";

/** The library kept on this device, made the first time it's asked for. */
export function yourLibraryId(): string {
  let id = localStorage.getItem(KEY);
  if (!id) {
    id = generateRoomId();
    localStorage.setItem(KEY, id);
  }
  return id;
}
