/**
 * Creates an admin account, or resets an existing account's password and makes
 * it an admin. No credentials are hard-coded anywhere: pass them in the
 * environment for this one command.
 *
 *   ADMIN_EMAIL=owner@example.com ADMIN_PASSWORD='a-long-passphrase-123' ADMIN_NAME='Owner' npm run admin:create
 */
import { connect } from "./_db";
import { hashPassword, isStrongEnough, PASSWORD_RULES } from "../src/lib/auth/password";

const sql = connect();

async function main() {
  const email = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? "";
  const name = (process.env.ADMIN_NAME || "Store Admin").trim();

  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("Set ADMIN_EMAIL to a valid email address.");
  if (!isStrongEnough(password) || password.length < 12)
    throw new Error(`ADMIN_PASSWORD is too weak. Admin passwords need 12+ characters. ${PASSWORD_RULES}`);

  const hash = await hashPassword(password);
  const [existing] = await sql<{ id: number }[]>`select id from users where lower(email) = ${email}`;
  if (existing) {
    await sql`update users set password_hash = ${hash}, role = 'admin', is_active = true, name = ${name} where id = ${existing.id}`;
    // Sign the account out everywhere so the old password's sessions stop working.
    await sql`update sessions set expires_at = now() where user_id = ${existing.id}`;
    console.log(`Updated ${email}: role=admin, password reset, existing sessions ended.`);
  } else {
    await sql`insert into users (name, email, password_hash, role) values (${name}, ${email}, ${hash}, 'admin')`;
    console.log(`Created admin ${email}.`);
  }
  await sql`insert into audit_logs (actor_email, action, entity_type, entity_id)
            values ('cli', 'admin.create_or_reset', 'user', ${email})`;
}

main()
  .catch((err) => {
    console.error(err.message ?? err);
    process.exitCode = 1;
  })
  .finally(() => sql.end());
