import type { Account } from "./session";

/** Invited by email, or by opening an ensemble's link. */
export async function isInvited(
  db: D1Database,
  { id, email }: Account,
): Promise<boolean> {
  const { invited } = (await db
    .prepare(
      `SELECT EXISTS (SELECT 1 FROM invites WHERE email = ?)
           OR EXISTS (SELECT 1 FROM memberships WHERE account_id = ?) AS invited`,
    )
    .bind(email, id)
    .first<{ invited: number }>())!;
  return invited === 1;
}
