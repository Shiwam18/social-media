import crypto from "crypto";

interface TempMediaEntry {
  buffer: Buffer;
  mime: string;
  createdAt: number;
}

const globalStore = globalThis as unknown as {
  __spTempMediaStore?: Map<string, TempMediaEntry>;
};

const store = (globalStore.__spTempMediaStore ??= new Map<string, TempMediaEntry>());

const MAX_AGE_MS = 1000 * 60 * 15; // 15 minutes

function pruneExpired() {
  const now = Date.now();
  for (const [id, entry] of store.entries()) {
    if (now - entry.createdAt > MAX_AGE_MS) {
      store.delete(id);
    }
  }
}

export function saveTempDataUri(dataUri: string): { id: string; mime: string } | null {
  pruneExpired();
  const match = dataUri.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  const mime = match[1];
  const buffer = Buffer.from(match[2], "base64");
  const id = crypto.randomBytes(16).toString("hex");
  store.set(id, { buffer, mime, createdAt: Date.now() });
  return { id, mime };
}

export function getTempMedia(id: string): TempMediaEntry | null {
  pruneExpired();
  return store.get(id) ?? null;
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
