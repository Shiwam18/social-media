import { NextResponse } from "next/server";
import { getSessionId } from "@/lib/auth-session";
import { clearPublishLogs, getPublishLogs } from "@/lib/publish-logs";

export async function GET() {
  const sessionId = await getSessionId();
  const logs = await getPublishLogs(sessionId);
  return NextResponse.json({ logs });
}

export async function DELETE() {
  const sessionId = await getSessionId();
  await clearPublishLogs(sessionId);
  return NextResponse.json({ ok: true });
}
