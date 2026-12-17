/**
 * A room's ID, or a piece's ID followed by `.ink` for the room holding its
 * annotations. The ID is random and long enough that knowing it is the key
 * to the room.
 */
export const ROOM_NAME = "[a-z2-9]{16}(?:\\.ink)?";
