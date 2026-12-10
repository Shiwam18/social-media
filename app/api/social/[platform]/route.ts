import { NextRequest, NextResponse } from "next/server";
import {
  getEffectiveOAuthApps,
  getOrCreateSessionId,
  getStoredTokens,
  setStoredToken,
  StoredPlatformToken,
} from "@/lib/auth-session";
import { getRequestOrigin } from "@/lib/oauth-helpers";
import { recordPublishLog } from "@/lib/publish-logs";
import { publishToPlatform, ResolvedPlatformAuth } from "@/lib/social-publishers";
import { PlatformId, SocialPublishRequest } from "@/lib/types";

const VALID_PLATFORMS = new Set<PlatformId>(["instagram", "facebook", "twitter"]);

async function maybeRefreshTwitterToken(
  token: StoredPlatformToken
): Promise<StoredPlatformToken> {
  if (
    token.platform !== "twitter" ||
    !token.refreshToken ||
    !token.expiresAt
  ) {
    return token;
  }

  const expiresMs = Date.parse(token.expiresAt);
  if (Number.isNaN(expiresMs) || expiresMs - Date.now() > 60_000) {
    return token;
  }

  const apps = await getEffectiveOAuthApps();
  if (!apps.twitterClientId) return token;

  try {
    const body = new URLSearchParams({
      refresh_token: token.refreshToken,
      grant_type: "refresh_token",
      client_id: apps.twitterClientId,
    });
    const headers: Record<string, string> = {
      "Content-Type": "application/x-www-form-urlencoded",
    };
    if (apps.twitterClientSecret) {
      const basic = Buffer.from(
        `${apps.twitterClientId}:${apps.twitterClientSecret}`
      ).toString("base64");
      headers.Authorization = `Basic ${basic}`;
    }

    const res = await fetch("https://api.x.com/2/oauth2/token", {
      method: "POST",
      headers,
      body,
    });
    if (!res.ok) return token;
    const json = (await res.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
    };
    if (!json.access_token) return token;

    const updated: StoredPlatformToken = {
      ...token,
      accessToken: json.access_token,
      refreshToken: json.refresh_token ?? token.refreshToken,
      expiresAt: json.expires_in
        ? new Date(Date.now() + json.expires_in * 1000).toISOString()
        : token.expiresAt,
    };
    await setStoredToken(updated);
    return updated;
  } catch {
    return token;
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ platform: string }> }
) {
  try {
    const { platform } = await params;
    if (!VALID_PLATFORMS.has(platform as PlatformId)) {
      return NextResponse.json(
        { error: `Unsupported platform "${platform}".` },
        { status: 404 }
      );
    }

    const body = (await request.json()) as Omit<SocialPublishRequest, "platform">;
    const storedTokens = await getStoredTokens();
    const authMap: Partial<Record<PlatformId, ResolvedPlatformAuth>> = {};

    const platformId = platform as PlatformId;
    let stored = storedTokens[platformId];
    if (stored && platformId === "twitter") {
      stored = await maybeRefreshTwitterToken(stored);
    }
    if (stored) {
      authMap[platformId] = {
        token: stored.accessToken,
        accountId: stored.accountId,
        username: stored.username,
        apiBase: stored.apiBase,
      };
    }

    const result = await publishToPlatform(
      {
        ...body,
        platform: platformId,
      },
      {
        auth: authMap,
        publicOrigin: getRequestOrigin(request),
      }
    );

    const sessionId = await getOrCreateSessionId();
    await recordPublishLog(sessionId, result);

    return NextResponse.json(result, {
      status: result.success ? 200 : result.httpStatus,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Publish request failed." },
      { status: 500 }
    );
  }
}
