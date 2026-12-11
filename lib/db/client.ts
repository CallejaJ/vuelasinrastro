import postgres from "postgres";
import { env } from "@/lib/env";

export type Sql = ReturnType<typeof postgres>;

// Next reloads modules in development; keeping the pool on globalThis avoids one connection per reload.
const globalForDb = globalThis as unknown as { sql?: Sql };

export function db(): Sql {
  if (!globalForDb.sql) {
    globalForDb.sql = postgres(env().DATABASE_URL, {
      max: 3,
      ssl: "require",
      // Neon and Supabase poolers in transaction mode do not support prepared statements.
      prepare: false,
      transform: { undefined: null },
    });
  }
  return globalForDb.sql;
}

export async function closeDb(): Promise<void> {
  await globalForDb.sql?.end();
  globalForDb.sql = undefined;
}
