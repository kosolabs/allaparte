import { isValidRoomId } from "#viritura/crdt/roomId.ts";

/** The ensemble a shared link opens, if it's an ensemble's link. */
export function ensembleOfLink(link: string): string | undefined {
  if (!URL.canParse(link.trim())) return undefined;
  const [, route, id] = new URL(link.trim()).pathname.split("/");
  return route === "e" && id && isValidRoomId(id) ? id : undefined;
}
