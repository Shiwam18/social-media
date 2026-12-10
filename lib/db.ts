import { neon } from "@neondatabase/serverless";

export function getDatabaseUrl(): string | undefined {
  return process.env.NEON_DB_URL || process.env.DATABASE_URL || undefined;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(getDatabaseUrl());
}

const globalForDb = globalThis as unknown as {
  __spSchemaPromise?: Promise<void>;
};

export function getSql() {
  const url = getDatabaseUrl();
  if (!url) {
    throw new Error("NEON_DB_URL is not configured.");
  }
  return neon(url);
}

export async function ensureSchema(): Promise<void> {
  if (!isDatabaseConfigured()) return;
  if (globalForDb.__spSchemaPromise) {
    return globalForDb.__spSchemaPromise;
  }

  const init = (async () => {
    const sql = getSql();
    await sql`
      CREATE TABLE IF NOT EXISTS media_objects (
        id TEXT PRIMARY KEY,
        mime TEXT NOT NULL,
        data_base64 TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        expires_at TIMESTAMPTZ NOT NULL
      )
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS social_sessions (
        session_id TEXT NOT NULL,
        platform TEXT NOT NULL,
        encrypted_payload TEXT NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (session_id, platform)
      )
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS publish_logs (
        id TEXT PRIMARY KEY,
        session_id TEXT,
        platform TEXT NOT NULL,
        success BOOLEAN NOT NULL,
        http_status INTEGER NOT NULL,
        post_id TEXT,
        permalink TEXT,
        endpoint TEXT NOT NULL,
        request_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
        response_body JSONB NOT NULL DEFAULT '{}'::jsonb,
        warning TEXT,
        error TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
  })().catch((err) => {
    globalForDb.__spSchemaPromise = undefined;
    throw err;
  });

  globalForDb.__spSchemaPromise = init;
  return init;
}
