import { generateRoomId } from "#viritura/crdt/roomId.ts";
import { UserRound } from "@lucide/svelte";
import type { Dialogs } from "kosui";
import { generateName } from "./generated-name.js";
import type { Library } from "./library.js";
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
 * Who you are in an ensemble: your library's owner, under a generated name
 * until you choose one.
 */
export async function yourself(yours: Library): Promise<Member> {
  await yours.ready;
  const { id, name } = yours.owner();
  if (name) return { id, name };
  const generated = generateName();
  yours.nameOwner(generated);
  return { id, name: generated };
}

/** Asks for a new name and keeps it in your library. */
export async function renameYourself(
  dialogs: Dialogs,
  yours: Library,
): Promise<string | undefined> {
  const name = await dialogs.prompt({
    icon: UserRound,
    title: "Your name",
    message: "Everyone in your ensembles sees it.",
    input: { value: yours.owner().name, placeholder: "Name" },
    acceptText: "Save",
  });
  if (!name?.trim()) return undefined;
  yours.nameOwner(name.trim());
  return name.trim();
}
