import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getEffectiveOAuthApps, setOAuthState } from "@/lib/auth-session";
import { buildAppRedirect, getRequestOrigin } from "@/lib/oauth-helpers";

export async function GET(request: NextRequest) {
  const origin = getRequestOrigin(request);
  const apps = await getEffectiveOAuthApps();

  if (!apps.metaAppId || !apps.metaAppSecret) {
    return NextResponse.redirect(
      buildAppRedirect(origin, {
        auth: "meta",
        error:
          "Meta App ID and App Secret are not configured. Add them in OAuth App Setup in the Login Pane or .env.local.",
      })
    );
  }

  const targetParam = request.nextUrl.searchParams.get("target");
  const target: "facebook" | "instagram" | "both" =
    targetParam === "facebook" || targetParam === "instagram"
      ? targetParam
      : "both";

  const state = crypto.randomBytes(24).toString("hex");
  await setOAuthState({
    state,
    platform: "meta",
    target,
    origin,
    createdAt: Date.now(),
  });

  const redirectUri = `${origin}/api/auth/meta/callback`;
  const authUrl = new URL("https://www.facebook.com/v21.0/dialog/oauth");
  authUrl.searchParams.set("client_id", apps.metaAppId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("response_type", "code");

  if (apps.metaConfigId) {
    // Facebook Login for Business uses a Configuration ID instead of raw scopes
    authUrl.searchParams.set("config_id", apps.metaConfigId);
    authUrl.searchParams.set("override_default_response_type", "true");
  } else {
    const scopes =
      target === "instagram"
        ? ["pages_show_list", "instagram_basic", "instagram_content_publish"]
        : target === "facebook"
          ? ["pages_show_list", "pages_read_engagement", "pages_manage_posts"]
          : [
              "pages_show_list",
              "pages_read_engagement",
              "pages_manage_posts",
              "instagram_basic",
              "instagram_content_publish",
            ];
    authUrl.searchParams.set("scope", scopes.join(","));
  }

  return NextResponse.redirect(authUrl.toString());
}
