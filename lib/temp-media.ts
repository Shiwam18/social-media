import crypto from "crypto";
import { ensureSchema, getSql, isDatabaseConfigured } from "./db";

interface TempMediaEntry {
  buffer: Buffer;
  mime: string;
  createdAt: number;
}

const globalStore = globalThis as unknown as {
  __spTempMediaStore?: Map<string, TempMediaEntry>;
};

const store = (globalStore.__spTempMediaStore ??= new Map<string, TempMediaEntry>());

const MAX_AGE_MS = 1000 * 60 * 60; // 60 minutes

function pruneMemoryExpired() {
  const now = Date.now();
  for (const [id, entry] of store.entries()) {
    if (now - entry.createdAt > MAX_AGE_MS) {
      store.delete(id);
    }
  }
}

export async function saveTempDataUri(
  dataUri: string
): Promise<{ id: string; mime: string } | null> {
  const match = dataUri.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  const mime = match[1];
  const base64 = match[2];
  const id = crypto.randomBytes(16).toString("hex");

  if (isDatabaseConfigured()) {
    try {
      await ensureSchema();
      const sql = getSql();
      const expiresAt = new Date(Date.now() + MAX_AGE_MS).toISOString();
      await sql`DELETE FROM media_objects WHERE expires_at < NOW()`;
      await sql`
        INSERT INTO media_objects (id, mime, data_base64, expires_at)
        VALUES (${id}, ${mime}, ${base64}, ${expiresAt})
      `;
      return { id, mime };
    } catch {
      // Fall back to in-memory store if DB write fails transiently
    }
  }

  pruneMemoryExpired();
  const buffer = Buffer.from(base64, "base64");
  store.set(id, { buffer, mime, createdAt: Date.now() });
  return { id, mime };
}

export async function getTempMedia(
  id: string
): Promise<{ buffer: Buffer; mime: string } | null> {
  if (isDatabaseConfigured()) {
    try {
      await ensureSchema();
      const sql = getSql();
      const rows = (await sql`
        SELECT mime, data_base64
        FROM media_objects
        WHERE id = ${id} AND expires_at > NOW()
        LIMIT 1
      `) as Array<{ mime: string; data_base64: string }>;
      if (rows.length > 0) {
        return {
          mime: rows[0].mime,
          buffer: Buffer.from(rows[0].data_base64, "base64"),
        };
      }
    } catch {
      // Fall through to memory store
    }
  }

  pruneMemoryExpired();
  const entry = store.get(id);
  if (!entry) return null;
  return { buffer: entry.buffer, mime: entry.mime };
}

export function isPublicHttpsOrigin(origin?: string): boolean {
  if (!origin) return false;
  try {
    const url = new URL(origin);
    if (url.protocol !== "https:") return false;
    const host = url.hostname.toLowerCase();
    return host !== "localhost" && host !== "127.0.0.1" && host !== "0.0.0.0";
  } catch {
    return false;
  }
}
