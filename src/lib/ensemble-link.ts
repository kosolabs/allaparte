import { resolve } from "$app/paths";
import { isValidRoomId } from "#viritura/crdt/roomId.ts";

/** The link that opens an ensemble, and joins it. */
export function linkTo(ensemble: string): string {
  return new URL(resolve("/e/[ensemble]", { ensemble }), location.origin).href;
}

/** The ensemble a shared link opens, if it's an ensemble's link. */
export function ensembleOfLink(link: string): string | undefined {
  if (!URL.canParse(link.trim())) return undefined;
  const [, route, id] = new URL(link.trim()).pathname.split("/");
  return route === "e" && id && isValidRoomId(id) ? id : undefined;
}
