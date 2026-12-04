/**
 * A registered room's ID, or a piece's ID followed by `.ink` for the room
 * holding its annotations, which is allowed wherever the piece is.
 */
export const ROOM_NAME = "[a-z2-9]{16}(?:\\.ink)?";

export async function isRegistered(
  db: D1Database,
  roomName: string,
): Promise<boolean> {
  const room = await db
    .prepare("SELECT 1 FROM rooms WHERE id = ?")
    .bind(roomName.slice(0, 16))
    .first();
  return room !== null;
}
