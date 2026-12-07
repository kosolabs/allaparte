import { generateRoomId } from "../vendor/viritura/packages/crdt/src/roomId";

export async function listEnsembles(
  db: D1Database,
  accountId: string,
): Promise<Response> {
  const { results } = await db
    .prepare(
      `SELECT ensembles.id, ensembles.name, memberships.member_id AS memberId
       FROM memberships JOIN ensembles ON ensembles.id = memberships.ensemble_id
       WHERE memberships.account_id = ?
       ORDER BY ensembles.name`,
    )
    .bind(accountId)
    .all();
  return Response.json(results);
}

/** A new ensemble, with the account that created it as its first member. */
export async function createEnsemble(
  db: D1Database,
  accountId: string,
  name: unknown,
): Promise<Response> {
  if (typeof name !== "string" || !name.trim()) {
    return new Response("An ensemble needs a name", { status: 400 });
  }
  const ensemble = { id: generateRoomId(), name: name.trim() };
  const memberId = generateRoomId();
  await db.batch([
    db
      .prepare("INSERT INTO ensembles (id, name) VALUES (?, ?)")
      .bind(ensemble.id, ensemble.name),
    db
      .prepare("INSERT INTO rooms (id, ensemble_id) VALUES (?, ?)")
      .bind(ensemble.id, ensemble.id),
    db
      .prepare(
        "INSERT INTO memberships (ensemble_id, account_id, member_id) VALUES (?, ?, ?)",
      )
      .bind(ensemble.id, accountId, memberId),
  ]);
  return Response.json({ ...ensemble, memberId }, { status: 201 });
}

/** Opening an ensemble's link makes the account a member. */
export async function joinEnsemble(
  db: D1Database,
  ensembleId: string,
  accountId: string,
): Promise<Response> {
  const ensemble = await db
    .prepare("SELECT name FROM ensembles WHERE id = ?")
    .bind(ensembleId)
    .first<{ name: string }>();
  if (!ensemble) return new Response("Not found", { status: 404 });

  const memberId =
    (await memberIdOf(db, ensembleId, accountId)) ??
    (await addMember(db, ensembleId, accountId));
  return Response.json({ name: ensemble.name, memberId });
}

async function addMember(
  db: D1Database,
  ensembleId: string,
  accountId: string,
): Promise<string> {
  const memberId = generateRoomId();
  const { meta } = await db
    .prepare(
      `INSERT INTO memberships (ensemble_id, account_id, member_id)
       VALUES (?, ?, ?) ON CONFLICT DO NOTHING`,
    )
    .bind(ensembleId, accountId, memberId)
    .run();
  if (meta.changes) return memberId;
  // The same account joined at the same moment on another device.
  return (await memberIdOf(db, ensembleId, accountId))!;
}

export async function memberIdOf(
  db: D1Database,
  ensembleId: string,
  accountId: string,
): Promise<string | undefined> {
  const membership = await db
    .prepare(
      "SELECT member_id FROM memberships WHERE ensemble_id = ? AND account_id = ?",
    )
    .bind(ensembleId, accountId)
    .first<{ member_id: string }>();
  return membership?.member_id;
}

export async function registerPiece(
  db: D1Database,
  ensembleId: string,
  pieceId: string,
): Promise<Response> {
  await db
    .prepare("INSERT INTO rooms (id, ensemble_id) VALUES (?, ?)")
    .bind(pieceId, ensembleId)
    .run();
  return new Response(null, { status: 204 });
}

export async function removeMember(
  db: D1Database,
  ensembleId: string,
  memberId: string,
): Promise<Response> {
  await db
    .prepare("DELETE FROM memberships WHERE ensemble_id = ? AND member_id = ?")
    .bind(ensembleId, memberId)
    .run();
  return new Response(null, { status: 204 });
}
