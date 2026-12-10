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
        auth: "instagram",
        error: oauthError,
      })
    );
  }

  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const savedState = await consumeOAuthState();

  if (
    !savedState ||
    savedState.platform !== "instagram" ||
    !state ||
    state !== savedState.state ||
    !code
  ) {
    return NextResponse.redirect(
      buildAppRedirect(fallbackOrigin, {
        auth: "instagram",
        error: "Invalid or expired Instagram OAuth state. Please try again.",
      })
    );
  }

  const origin = savedState.origin || fallbackOrigin;
  const apps = await getEffectiveOAuthApps();
  if (!apps.instagramAppId || !apps.instagramAppSecret) {
    return NextResponse.redirect(
      buildAppRedirect(origin, {
        auth: "instagram",
        error: "Instagram App credentials missing on server.",
      })
    );
  }

  try {
    const redirectUri = `${origin}/api/auth/instagram/callback`;
    const form = new URLSearchParams({
      client_id: apps.instagramAppId,
      client_secret: apps.instagramAppSecret,
      grant_type: "authorization_code",
      redirect_uri: redirectUri,
      code,
    });

    const tokenRes = await fetch("https://api.instagram.com/oauth/access_token", {
      method: "POST",
      body: form,
    });
    const tokenJson = (await tokenRes.json()) as {
      access_token?: string;
      user_id?: string | number;
      error_message?: string;
    };

    if (!tokenRes.ok || !tokenJson.access_token) {
      return NextResponse.redirect(
        buildAppRedirect(origin, {
          auth: "instagram",
          error:
            tokenJson.error_message ||
            "Failed to exchange Instagram authorization code.",
        })
      );
    }

    let accessToken = tokenJson.access_token;

    // Exchange for long-lived Instagram token when available
    const llUrl = new URL("https://graph.instagram.com/access_token");
    llUrl.searchParams.set("grant_type", "ig_exchange_token");
    llUrl.searchParams.set("client_secret", apps.instagramAppSecret);
    llUrl.searchParams.set("access_token", accessToken);
    const llRes = await fetch(llUrl);
    if (llRes.ok) {
      const llJson = (await llRes.json()) as { access_token?: string };
      if (llJson.access_token) accessToken = llJson.access_token;
    }

    const meUrl = new URL("https://graph.instagram.com/v21.0/me");
    meUrl.searchParams.set(
      "fields",
      "user_id,username,name,profile_picture_url"
    );
    meUrl.searchParams.set("access_token", accessToken);
    const meRes = await fetch(meUrl);
    const meJson = (await meRes.json()) as {
      user_id?: string;
      id?: string;
      username?: string;
      name?: string;
      profile_picture_url?: string;
      error?: { message?: string };
    };

    const igUserId =
      meJson.user_id ||
      meJson.id ||
      (tokenJson.user_id ? String(tokenJson.user_id) : "");

    if (!igUserId) {
      return NextResponse.redirect(
        buildAppRedirect(origin, {
          auth: "instagram",
          error:
            meJson.error?.message ||
            "Could not load Instagram profile after login.",
        })
      );
    }

    await setStoredToken({
      platform: "instagram",
      accessToken,
      accountId: igUserId,
      displayName: meJson.name || meJson.username || `IG ${igUserId}`,
      username: meJson.username,
      avatarUrl: meJson.profile_picture_url,
      authMethod: "oauth",
      apiBase: "instagram",
    });

    return NextResponse.redirect(
      buildAppRedirect(origin, {
        auth: "instagram",
        status: "connected",
      })
    );
  } catch (err) {
    return NextResponse.redirect(
      buildAppRedirect(origin, {
        auth: "instagram",
        error:
          err instanceof Error
            ? err.message
            : "Instagram OAuth callback failed.",
      })
    );
  }
}
