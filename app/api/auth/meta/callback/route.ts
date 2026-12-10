import { NextRequest, NextResponse } from "next/server";
import {
  clearPendingMetaPages,
  consumeOAuthState,
  getEffectiveOAuthApps,
  setPendingMetaPages,
  setStoredToken,
  StoredMetaPageWithToken,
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
        auth: "meta",
        error: oauthError,
      })
    );
  }

  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const savedState = await consumeOAuthState();

  if (
    !savedState ||
    savedState.platform !== "meta" ||
    !state ||
    state !== savedState.state ||
    !code
  ) {
    return NextResponse.redirect(
      buildAppRedirect(fallbackOrigin, {
        auth: "meta",
        error: "Invalid or expired Meta OAuth state. Please try logging in again.",
      })
    );
  }

  const origin = savedState.origin || fallbackOrigin;
  const apps = await getEffectiveOAuthApps();
  if (!apps.metaAppId || !apps.metaAppSecret) {
    return NextResponse.redirect(
      buildAppRedirect(origin, {
        auth: "meta",
        error: "Meta App credentials missing on server.",
      })
    );
  }

  try {
    const redirectUri = `${origin}/api/auth/meta/callback`;
    const tokenUrl = new URL("https://graph.facebook.com/v21.0/oauth/access_token");
    tokenUrl.searchParams.set("client_id", apps.metaAppId);
    tokenUrl.searchParams.set("client_secret", apps.metaAppSecret);
    tokenUrl.searchParams.set("redirect_uri", redirectUri);
    tokenUrl.searchParams.set("code", code);

    const tokenRes = await fetch(tokenUrl);
    const tokenJson = (await tokenRes.json()) as {
      access_token?: string;
      error?: { message?: string };
    };

    if (!tokenRes.ok || !tokenJson.access_token) {
      return NextResponse.redirect(
        buildAppRedirect(origin, {
          auth: "meta",
          error:
            tokenJson.error?.message || "Failed to exchange Meta OAuth code.",
        })
      );
    }

    let userToken = tokenJson.access_token;

    // Attempt exchange for long-lived user token (non-fatal if Meta declines)
    const llUrl = new URL("https://graph.facebook.com/v21.0/oauth/access_token");
    llUrl.searchParams.set("grant_type", "fb_exchange_token");
    llUrl.searchParams.set("client_id", apps.metaAppId);
    llUrl.searchParams.set("client_secret", apps.metaAppSecret);
    llUrl.searchParams.set("fb_exchange_token", userToken);
    const llRes = await fetch(llUrl);
    if (llRes.ok) {
      const llJson = (await llRes.json()) as { access_token?: string };
      if (llJson.access_token) userToken = llJson.access_token;
    }

    const pagesUrl = new URL("https://graph.facebook.com/v21.0/me/accounts");
    pagesUrl.searchParams.set(
      "fields",
      "id,name,access_token,picture{url},instagram_business_account{id,username,name,profile_picture_url}"
    );
    pagesUrl.searchParams.set("access_token", userToken);

    const pagesRes = await fetch(pagesUrl);
    const pagesJson = (await pagesRes.json()) as {
      data?: Array<{
        id: string;
        name: string;
        access_token?: string;
        picture?: { data?: { url?: string } };
        instagram_business_account?: {
          id: string;
          username?: string;
          name?: string;
          profile_picture_url?: string;
        };
      }>;
      error?: { message?: string };
    };

    if (!pagesRes.ok) {
      return NextResponse.redirect(
        buildAppRedirect(origin, {
          auth: "meta",
          error:
            pagesJson.error?.message ||
            "Could not load Facebook Pages for this account.",
        })
      );
    }

    const pages: StoredMetaPageWithToken[] = (pagesJson.data ?? []).map((p) => ({
      pageId: p.id,
      pageName: p.name,
      pageAccessToken: p.access_token || userToken,
      pageAvatarUrl: p.picture?.data?.url,
      instagramBusinessId: p.instagram_business_account?.id,
      instagramUsername: p.instagram_business_account?.username,
      instagramName: p.instagram_business_account?.name,
      instagramAvatarUrl: p.instagram_business_account?.profile_picture_url,
    }));

    if (pages.length === 0) {
      return NextResponse.redirect(
        buildAppRedirect(origin, {
          auth: "meta",
          error:
            "No Facebook Pages found on this Meta account. Meta requires a Facebook Page (and linked Instagram Business/Creator account) to publish via Graph API.",
        })
      );
    }

    if (pages.length === 1) {
      const only = pages[0];
      await clearPendingMetaPages();
      if (savedState.target !== "instagram") {
        await setStoredToken({
          platform: "facebook",
          accessToken: only.pageAccessToken,
          accountId: only.pageId,
          displayName: only.pageName,
          avatarUrl: only.pageAvatarUrl,
          authMethod: "oauth",
        });
      }
      if (only.instagramBusinessId) {
        await setStoredToken({
          platform: "instagram",
          accessToken: only.pageAccessToken,
          accountId: only.instagramBusinessId,
          displayName:
            only.instagramName || only.instagramUsername || only.pageName,
          username: only.instagramUsername,
          avatarUrl: only.instagramAvatarUrl,
          authMethod: "oauth",
          apiBase: "facebook",
        });
      } else if (savedState.target === "instagram") {
        return NextResponse.redirect(
          buildAppRedirect(origin, {
            auth: "meta",
            error: `Connected Facebook Page "${only.pageName}", but it has no linked Instagram Business/Creator account.`,
          })
        );
      }

      return NextResponse.redirect(
        buildAppRedirect(origin, {
          auth: "meta",
          status: "connected",
        })
      );
    }

    // Multiple Pages: let user select which Page / IG account in the Login Pane
    await setPendingMetaPages(pages);
    return NextResponse.redirect(
      buildAppRedirect(origin, {
        auth: "meta",
        status: "select_page",
      })
    );
  } catch (err) {
    return NextResponse.redirect(
      buildAppRedirect(origin, {
        auth: "meta",
        error: err instanceof Error ? err.message : "Meta OAuth callback failed.",
      })
    );
  }
}
