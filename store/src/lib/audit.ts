import "server-only";
import type { Db } from "./db";
import type { SessionUser } from "./auth/session";

/** Appends to the immutable audit log. Pass the transaction so the log commits with the change. */
export async function audit(
  db: Db,
  actor: Pick<SessionUser, "userId" | "email"> | null,
  action: string,
  entityType: string,
  entityId: string | number | null,
  details: Record<string, unknown> = {},
  ip: string | null = null,
) {
  await db`insert into audit_logs (actor_id, actor_email, action, entity_type, entity_id, details, ip)
           values (${actor?.userId ?? null}, ${actor?.email ?? null}, ${action}, ${entityType},
                   ${entityId === null ? null : String(entityId)}, ${db.json(details as never)}, ${ip})`;
}
