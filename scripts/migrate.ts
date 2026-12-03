// Applies db/*.sql files in order, once each, recorded in schema_migrations.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import postgres from "postgres";

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!url) throw new Error("DATABASE_URL is not set");
const sql = postgres(url, { max: 1, onnotice: () => {} });

async function main() {
  await sql`CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`;
  await sql`SELECT pg_advisory_lock(424242)`; // two deploys at once won't both migrate
  try {
    const done = new Set((await sql`SELECT name FROM schema_migrations`).map((r) => r.name as string));
    const dir = join(process.cwd(), "db");
    for (const f of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
      if (done.has(f)) continue;
      await sql.begin(async (tx) => {
        await tx.unsafe(readFileSync(join(dir, f), "utf8"));
        await tx`INSERT INTO schema_migrations (name) VALUES (${f})`;
      });
      console.log("applied", f);
    }
  } finally {
    await sql`SELECT pg_advisory_unlock(424242)`;
  }
}

main().then(() => sql.end()).catch(async (e) => { console.error(e); await sql.end(); process.exit(1); });
