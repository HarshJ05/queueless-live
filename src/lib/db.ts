import postgres from "postgres";

function dbUrl(): string {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  return url;
}

const g = globalThis as unknown as { sql?: postgres.Sql };

/** One shared connection pool. prepare:false keeps it working behind poolers like Neon's PgBouncer. */
export const sql: postgres.Sql =
  g.sql ?? postgres(dbUrl(), { max: 5, prepare: false, idle_timeout: 20, transform: postgres.camel });
if (process.env.NODE_ENV !== "production") g.sql = sql;
