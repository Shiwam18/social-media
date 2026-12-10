import crypto from "crypto";
import { ensureSchema, getSql, isDatabaseConfigured } from "./db";
import { PlatformId, SocialPublishResult } from "./types";

export async function recordPublishLog(
  sessionId: string | null,
  result: SocialPublishResult
): Promise<void> {
  if (!isDatabaseConfigured()) return;
  try {
    await ensureSchema();
    const sql = getSql();
    const id = crypto.randomBytes(12).toString("hex");
    await sql`
      INSERT INTO publish_logs (
        id, session_id, platform, success, http_status,
        post_id, permalink, endpoint, request_payload, response_body,
        warning, error, created_at
      )
      VALUES (
        ${id},
        ${sessionId},
        ${result.platform},
        ${result.success},
        ${result.httpStatus},
        ${result.postId ?? null},
        ${result.permalink ?? null},
        ${result.endpoint},
        ${JSON.stringify(result.requestPayload ?? {})}::jsonb,
        ${JSON.stringify(result.responseBody ?? {})}::jsonb,
        ${result.warning ?? null},
        ${result.error ?? null},
        ${result.timestamp}
      )
    `;
  } catch {
    // Non-fatal: publishing already completed
  }
}

export async function getPublishLogs(
  sessionId: string | null,
  limit = 24
): Promise<SocialPublishResult[]> {
  if (!isDatabaseConfigured() || !sessionId) return [];
  try {
    await ensureSchema();
    const sql = getSql();
    const rows = (await sql`
      SELECT platform, success, http_status, post_id, permalink, endpoint,
             request_payload, response_body, warning, error, created_at
      FROM publish_logs
      WHERE session_id = ${sessionId}
      ORDER BY created_at DESC
      LIMIT ${limit}
    `) as Array<{
      platform: PlatformId;
      success: boolean;
      http_status: number;
      post_id: string | null;
      permalink: string | null;
      endpoint: string;
      request_payload: Record<string, unknown>;
      response_body: Record<string, unknown>;
      warning: string | null;
      error: string | null;
      created_at: string;
    }>;

    return rows.map((row) => ({
      platform: row.platform,
      success: row.success,
      mode: "live-api",
      endpoint: row.endpoint,
      httpStatus: row.http_status,
      postId: row.post_id ?? undefined,
      permalink: row.permalink ?? undefined,
      timestamp: new Date(row.created_at).toISOString(),
      requestPayload: row.request_payload ?? {},
      responseBody: row.response_body ?? {},
      warning: row.warning ?? undefined,
      error: row.error ?? undefined,
    }));
  } catch {
    return [];
  }
}

export async function clearPublishLogs(sessionId: string | null): Promise<void> {
  if (!isDatabaseConfigured() || !sessionId) return;
  try {
    await ensureSchema();
    const sql = getSql();
    await sql`DELETE FROM publish_logs WHERE session_id = ${sessionId}`;
  } catch {
    // Ignore DB cleanup errors
  }
}
