import { generateRoomId } from "#viritura/crdt/roomId.ts";
import { Library } from "./library.js";
import type { Member } from "./members.js";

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

/**
 * Who you are in an ensemble: your library's owner, under the name asked
 * for the first time. Without a name, you can't join.
 */
export async function yourself(
  askName: () => Promise<string | undefined>,
): Promise<Member | undefined> {
  const library = new Library(yourLibraryId(), { local: true });
  try {
    await library.ready;
    const { id, name } = library.owner();
    if (name) return { id, name };
    const given = (await askName())?.trim();
    if (!given) return undefined;
    library.nameOwner(given);
    return { id, name: given };
  } finally {
    await library.close();
  }
}
