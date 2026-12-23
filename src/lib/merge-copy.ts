import { copyInk, inkRoomId } from "./ink.svelte.js";
import { sameJson } from "./json.js";
import type { Library } from "./library.js";
import { copyNote } from "./piece-note.js";
import { correspondence, revise, type Revision } from "./revision.js";
import { withRoom } from "./room.js";
import { readScore } from "./score.js";

/**
 * Merges `copy`, a piece in your library, into `piece`, another version of
 * it: your ink, its note, your choice of parts and your setlists' entries move to
 * `piece`, and `copy` goes. Versions that differ merge only if `confirm`
 * agrees. Answers whether they merged.
 */
export async function mergeCopy(
  yours: Library,
  memberId: string,
  copy: string,
  piece: string,
  confirm: (revision: Revision) => Promise<boolean>,
): Promise<boolean> {
  const [from, to] = await Promise.all(
    [copy, piece].map((id) => withRoom(id, yours.roomsFor(id), readScore)),
  );
  if (!from || !to) throw new Error("The pieces couldn't be loaded.");
  const revision = revise(from, to);
  if (!sameJson(from, to) && !(await confirm(revision))) return false;
  const { bar, part } = correspondence(revision, to);

  await withRoom(inkRoomId(copy), yours.roomsFor(copy), (fromInk) =>
    withRoom(inkRoomId(piece), yours.roomsFor(piece), (toInk) => {
      copyInk(fromInk, toInk, memberId, (anchor) => ({
        ...anchor,
        measureId: bar(anchor.measureId),
        partId: part(anchor.partId),
      }));
      copyNote(fromInk, toInk);
    }),
  );

  const { members } = yours;
  const shown = members.partsShown(memberId, copy);
  if (shown && !members.partsShown(memberId, piece)) {
    members.setPartsShown(memberId, piece, shown.map(part));
  }
  const order = members.partsOrder(memberId, copy);
  if (order.length && !members.partsOrder(memberId, piece).length) {
    members.setPartsOrder(memberId, piece, order.map(part));
  }

  yours.setlists.replacePiece(copy, piece);
  yours.remove(copy);
  return true;
}
