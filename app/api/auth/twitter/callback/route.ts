import { NextRequest, NextResponse } from "next/server";
import {
  consumeOAuthState,
  getEffectiveOAuthApps,
  setStoredToken,
} from "@/lib/auth-session";
import { buildAppRedirect, getRequestOrigin } from "@/lib/oauth-helpers";

export async function GET(request: NextRequest) {
  const fallbackOrigin = getRequestOrigin(request);
  const oauthError =
    request.nextUrl.searchParams.get("error_description") ||
    request.nextUrl.searchParams.get("error");
  if (oauthError) {
    return NextResponse.redirect(
      buildAppRedirect(fallbackOrigin, {
        auth: "twitter",
        error: oauthError,
      })
    );
  }

  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const savedState = await consumeOAuthState();

  if (
    !savedState ||
    savedState.platform !== "twitter" ||
    !state ||
    state !== savedState.state ||
    !code ||
    !savedState.codeVerifier
  ) {
    return NextResponse.redirect(
      buildAppRedirect(fallbackOrigin, {
        auth: "twitter",
        error: "Invalid or expired X OAuth state. Please try logging in again.",
      })
    );
  }

  const origin = savedState.origin || fallbackOrigin;
  const apps = await getEffectiveOAuthApps();
  if (!apps.twitterClientId) {
    return NextResponse.redirect(
      buildAppRedirect(origin, {
        auth: "twitter",
        error: "X Client ID missing on server.",
      })
    );
  }

  try {
    const redirectUri = `${origin}/api/auth/twitter/callback`;
    const body = new URLSearchParams({
      code,
      grant_type: "authorization_code",
      redirect_uri: redirectUri,
      code_verifier: savedState.codeVerifier,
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

    const tokenRes = await fetch("https://api.x.com/2/oauth2/token", {
      method: "POST",
      headers,
      body,
    });

    const tokenJson = (await tokenRes.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      error_description?: string;
      error?: string;
    };

    if (!tokenRes.ok || !tokenJson.access_token) {
      return NextResponse.redirect(
        buildAppRedirect(origin, {
          auth: "twitter",
          error:
            tokenJson.error_description ||
            tokenJson.error ||
            "Failed to exchange X OAuth2 code.",
        })
      );
    }

    const meRes = await fetch(
      "https://api.x.com/2/users/me?user.fields=profile_image_url,username,name",
      {
        headers: {
          Authorization: `Bearer ${tokenJson.access_token}`,
        },
      }
    );
    const meJson = (await meRes.json()) as {
      data?: {
        id: string;
        name: string;
        username: string;
        profile_image_url?: string;
      };
      detail?: string;
      title?: string;
    };

    if (!meRes.ok || !meJson.data) {
      return NextResponse.redirect(
        buildAppRedirect(origin, {
          auth: "twitter",
          error:
            meJson.detail ||
            meJson.title ||
            "Authenticated with X, but could not load profile.",
        })
      );
    }

    const expiresAt = tokenJson.expires_in
      ? new Date(Date.now() + tokenJson.expires_in * 1000).toISOString()
      : undefined;

    await setStoredToken({
      platform: "twitter",
      accessToken: tokenJson.access_token,
      refreshToken: tokenJson.refresh_token,
      expiresAt,
      accountId: meJson.data.id,
      displayName: meJson.data.name,
      username: meJson.data.username,
      avatarUrl: meJson.data.profile_image_url,
      authMethod: "oauth",
    });

    return NextResponse.redirect(
      buildAppRedirect(origin, {
        auth: "twitter",
        status: "connected",
      })
    );
  } catch (err) {
    return NextResponse.redirect(
      buildAppRedirect(origin, {
        auth: "twitter",
        error: err instanceof Error ? err.message : "X OAuth callback failed.",
      })
    );
  }
}
