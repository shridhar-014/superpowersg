/**
 * Applies every migrations/*.sql file that has not been applied yet, in name
 * order, each inside its own transaction. Safe to run repeatedly.
 *   npm run db:migrate
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { connect } from "./_db";

const sql = connect();

async function main() {
  await sql`create table if not exists schema_migrations (
    version text primary key,
    applied_at timestamptz not null default now()
  )`;
  await sql`alter table schema_migrations enable row level security`;

  const dir = path.join(process.cwd(), "migrations");
  const files = readdirSync(dir).filter((f) => /^\d+_.+\.sql$/.test(f)).sort();
  const applied = new Set((await sql<{ version: string }[]>`select version from schema_migrations`).map((r) => r.version));

  let count = 0;
  for (const file of files) {
    if (applied.has(file)) continue;
    const body = readFileSync(path.join(dir, file), "utf8");
    process.stdout.write(`Applying ${file} … `);
    await sql.begin(async (tx) => {
      await tx.unsafe(body).simple();
      await tx`insert into schema_migrations (version) values (${file})`;
    });
    console.log("done");
    count++;
  }
  console.log(count ? `${count} migration(s) applied.` : "Database is up to date.");
}

main()
  .catch((err) => {
    console.error("\nMigration failed:", err.message ?? err);
    process.exitCode = 1;
  })
  .finally(() => sql.end());
