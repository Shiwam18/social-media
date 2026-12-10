import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getEffectiveOAuthApps, setOAuthState } from "@/lib/auth-session";
import { buildAppRedirect, getRequestOrigin } from "@/lib/oauth-helpers";

export async function GET(request: NextRequest) {
  const origin = getRequestOrigin(request);
  const apps = await getEffectiveOAuthApps();

  if (!apps.twitterClientId) {
    return NextResponse.redirect(
      buildAppRedirect(origin, {
        auth: "twitter",
        error:
          "X (Twitter) Client ID is not configured. Add it in OAuth App Setup in the Login Pane or .env.local.",
      })
    );
  }

  const state = crypto.randomBytes(24).toString("hex");
  const codeVerifier = crypto.randomBytes(48).toString("base64url");
  const codeChallenge = crypto
    .createHash("sha256")
    .update(codeVerifier)
    .digest("base64url");

  await setOAuthState({
    state,
    platform: "twitter",
    codeVerifier,
    origin,
    createdAt: Date.now(),
  });

  const redirectUri = `${origin}/api/auth/twitter/callback`;
  const authUrl = new URL("https://x.com/i/oauth2/authorize");
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("client_id", apps.twitterClientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set(
    "scope",
    "tweet.read tweet.write users.read offline.access media.write"
  );
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("code_challenge", codeChallenge);
  authUrl.searchParams.set("code_challenge_method", "S256");

  return NextResponse.redirect(authUrl.toString());
}
