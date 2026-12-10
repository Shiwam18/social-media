import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getEffectiveOAuthApps, setOAuthState } from "@/lib/auth-session";
import { buildAppRedirect, getRequestOrigin } from "@/lib/oauth-helpers";

export async function GET(request: NextRequest) {
  const origin = getRequestOrigin(request);
  const apps = await getEffectiveOAuthApps();

  if (!apps.instagramAppId || !apps.instagramAppSecret) {
    if (apps.metaAppId && apps.metaAppSecret) {
      return NextResponse.redirect(
        new URL("/api/auth/meta/login?target=instagram", origin).toString()
      );
    }

    return NextResponse.redirect(
      buildAppRedirect(origin, {
        auth: "instagram",
        error:
          "Instagram App ID/Secret (or Meta App ID/Secret) is not configured. Add it in OAuth App Setup in the Login Pane or .env.local.",
      })
    );
  }

  const state = crypto.randomBytes(24).toString("hex");
  await setOAuthState({
    state,
    platform: "instagram",
    origin,
    createdAt: Date.now(),
  });

  const redirectUri = `${origin}/api/auth/instagram/callback`;
  const authUrl = new URL("https://www.instagram.com/oauth/authorize");
  authUrl.searchParams.set("client_id", apps.instagramAppId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set(
    "scope",
    "instagram_business_basic,instagram_business_content_publish"
  );
  authUrl.searchParams.set("state", state);

  return NextResponse.redirect(authUrl.toString());
}
