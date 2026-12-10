import { NextRequest, NextResponse } from "next/server";
import {
  clearPendingMetaPages,
  getConnectedAccountsSummary,
  getEffectiveOAuthApps,
  getPendingMetaPages,
  getSavedOAuthApps,
  removeStoredToken,
  setSavedOAuthApps,
  setStoredToken,
} from "@/lib/auth-session";
import { AuthSessionSummary, OAuthAppConfig, PlatformId } from "@/lib/types";

const VALID_PLATFORMS = new Set<PlatformId>(["instagram", "facebook", "twitter"]);

export async function GET() {
  const [accounts, apps, savedApps, pendingPages] = await Promise.all([
    getConnectedAccountsSummary(),
    getEffectiveOAuthApps(),
    getSavedOAuthApps(),
    getPendingMetaPages(),
  ]);

  const metaReady = Boolean(apps.metaAppId && apps.metaAppSecret);
  const instagramDirectReady = Boolean(
    apps.instagramAppId && apps.instagramAppSecret
  );

  const summary: AuthSessionSummary = {
    accounts,
    oauthReady: {
      facebook: metaReady,
      instagram: instagramDirectReady || metaReady,
      instagramDirect: instagramDirectReady,
      twitter: Boolean(apps.twitterClientId),
    },
    oauthAppSaved: {
      metaAppId: savedApps.metaAppId ?? "",
      hasMetaAppSecret: Boolean(savedApps.metaAppSecret),
      metaConfigId: savedApps.metaConfigId ?? "",
      instagramAppId: savedApps.instagramAppId ?? "",
      hasInstagramAppSecret: Boolean(savedApps.instagramAppSecret),
      twitterClientId: savedApps.twitterClientId ?? "",
      hasTwitterClientSecret: Boolean(savedApps.twitterClientSecret),
    },
    pendingMetaPages: pendingPages.map((p) => ({
      pageId: p.pageId,
      pageName: p.pageName,
      pageAvatarUrl: p.pageAvatarUrl,
      instagramBusinessId: p.instagramBusinessId,
      instagramUsername: p.instagramUsername,
      instagramName: p.instagramName,
      instagramAvatarUrl: p.instagramAvatarUrl,
    })),
  };

  return NextResponse.json(summary);
}

interface SessionPostBody {
  action: "save-oauth-apps" | "connect-token" | "select-meta-page";
  oauthApps?: OAuthAppConfig;
  platform?: PlatformId;
  accessToken?: string;
  accountId?: string;
  pageId?: string;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as SessionPostBody;

    if (body.action === "save-oauth-apps") {
      const existing = await getSavedOAuthApps();
      const next: OAuthAppConfig = {
        metaAppId: body.oauthApps?.metaAppId?.trim() || undefined,
        metaAppSecret:
          body.oauthApps?.metaAppSecret?.trim() || existing.metaAppSecret,
        metaConfigId: body.oauthApps?.metaConfigId?.trim() || undefined,
        instagramAppId: body.oauthApps?.instagramAppId?.trim() || undefined,
        instagramAppSecret:
          body.oauthApps?.instagramAppSecret?.trim() ||
          existing.instagramAppSecret,
        twitterClientId: body.oauthApps?.twitterClientId?.trim() || undefined,
        twitterClientSecret:
          body.oauthApps?.twitterClientSecret?.trim() ||
          existing.twitterClientSecret,
      };
      if (body.oauthApps && "metaAppSecret" in body.oauthApps && body.oauthApps.metaAppSecret === "") {
        next.metaAppSecret = undefined;
      }
      if (body.oauthApps && "instagramAppSecret" in body.oauthApps && body.oauthApps.instagramAppSecret === "") {
        next.instagramAppSecret = undefined;
      }
      if (body.oauthApps && "twitterClientSecret" in body.oauthApps && body.oauthApps.twitterClientSecret === "") {
        next.twitterClientSecret = undefined;
      }
      await setSavedOAuthApps(next);
      return NextResponse.json({ ok: true });
    }

    if (body.action === "select-meta-page") {
      const pageId = body.pageId?.trim();
      if (!pageId) {
        return NextResponse.json(
          { error: "Please choose a Facebook Page." },
          { status: 400 }
        );
      }
      const pending = await getPendingMetaPages();
      const match = pending.find((p) => p.pageId === pageId);
      if (!match) {
        return NextResponse.json(
          { error: "Selected Facebook Page session expired. Please log in again." },
          { status: 400 }
        );
      }

      await setStoredToken({
        platform: "facebook",
        accessToken: match.pageAccessToken,
        accountId: match.pageId,
        displayName: match.pageName,
        avatarUrl: match.pageAvatarUrl,
        authMethod: "oauth",
      });

      if (match.instagramBusinessId) {
        await setStoredToken({
          platform: "instagram",
          accessToken: match.pageAccessToken,
          accountId: match.instagramBusinessId,
          displayName: match.instagramName || match.instagramUsername || match.pageName,
          username: match.instagramUsername,
          avatarUrl: match.instagramAvatarUrl,
          authMethod: "oauth",
          apiBase: "facebook",
        });
      }

      await clearPendingMetaPages();
      return NextResponse.json({ ok: true });
    }

    if (body.action === "connect-token") {
      const platform = body.platform;
      const accessToken = body.accessToken?.trim();
      const accountId = body.accountId?.trim();

      if (!platform || !VALID_PLATFORMS.has(platform)) {
        return NextResponse.json({ error: "Invalid platform." }, { status: 400 });
      }
      if (!accessToken) {
        return NextResponse.json(
          { error: "Access token is required." },
          { status: 400 }
        );
      }

      if (platform === "twitter") {
        const res = await fetch(
          "https://api.x.com/2/users/me?user.fields=profile_image_url,username,name",
          {
            headers: { Authorization: `Bearer ${accessToken}` },
          }
        );
        const json = (await res.json()) as {
          data?: {
            id: string;
            name: string;
            username: string;
            profile_image_url?: string;
          };
          detail?: string;
          title?: string;
        };
        if (!res.ok || !json.data) {
          return NextResponse.json(
            {
              error:
                json.detail ||
                json.title ||
                "X API rejected this token. Make sure it is an OAuth 2.0 User Access Token with tweet.write and users.read scopes.",
            },
            { status: 401 }
          );
        }

        await setStoredToken({
          platform: "twitter",
          accessToken,
          accountId: json.data.id,
          displayName: json.data.name,
          username: json.data.username,
          avatarUrl: json.data.profile_image_url,
          authMethod: "token",
        });

        return NextResponse.json({ ok: true });
      }

      if (platform === "facebook") {
        // Verify either a specific Page ID or fetch /me (Page token) / /me/accounts (User token)
        if (accountId) {
          const url = new URL(`https://graph.facebook.com/v21.0/${accountId}`);
          url.searchParams.set("fields", "id,name,picture{url}");
          url.searchParams.set("access_token", accessToken);
          const res = await fetch(url);
          const json = (await res.json()) as {
            id?: string;
            name?: string;
            picture?: { data?: { url?: string } };
            error?: { message?: string };
          };
          if (!res.ok || !json.id) {
            return NextResponse.json(
              {
                error:
                  json.error?.message ||
                  "Facebook Graph API could not verify this Page ID and token.",
              },
              { status: 401 }
            );
          }

          await setStoredToken({
            platform: "facebook",
            accessToken,
            accountId: json.id,
            displayName: json.name || `Page ${json.id}`,
            avatarUrl: json.picture?.data?.url,
            authMethod: "token",
          });
          return NextResponse.json({ ok: true });
        }

        // Try /me/accounts (User access token)
        const accountsUrl = new URL("https://graph.facebook.com/v21.0/me/accounts");
        accountsUrl.searchParams.set(
          "fields",
          "id,name,access_token,picture{url},instagram_business_account{id,username,name,profile_picture_url}"
        );
        accountsUrl.searchParams.set("access_token", accessToken);
        const accRes = await fetch(accountsUrl);
        const accJson = (await accRes.json()) as {
          data?: Array<{
            id: string;
            name: string;
            access_token: string;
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

        if (accRes.ok && accJson.data && accJson.data.length > 0) {
          const first = accJson.data[0];
          await setStoredToken({
            platform: "facebook",
            accessToken: first.access_token || accessToken,
            accountId: first.id,
            displayName: first.name,
            avatarUrl: first.picture?.data?.url,
            authMethod: "token",
          });
          if (first.instagram_business_account) {
            await setStoredToken({
              platform: "instagram",
              accessToken: first.access_token || accessToken,
              accountId: first.instagram_business_account.id,
              displayName:
                first.instagram_business_account.name ||
                first.instagram_business_account.username ||
                first.name,
              username: first.instagram_business_account.username,
              avatarUrl: first.instagram_business_account.profile_picture_url,
              authMethod: "token",
              apiBase: "facebook",
            });
          }
          return NextResponse.json({ ok: true });
        }

        // Fallback: maybe it's already a Page Access Token, so /me returns the Page
        const meUrl = new URL("https://graph.facebook.com/v21.0/me");
        meUrl.searchParams.set("fields", "id,name,picture{url}");
        meUrl.searchParams.set("access_token", accessToken);
        const meRes = await fetch(meUrl);
        const meJson = (await meRes.json()) as {
          id?: string;
          name?: string;
          picture?: { data?: { url?: string } };
          error?: { message?: string };
        };
        if (!meRes.ok || !meJson.id) {
          return NextResponse.json(
            {
              error:
                meJson.error?.message ||
                accJson.error?.message ||
                "Facebook Graph API rejected this token.",
            },
            { status: 401 }
          );
        }

        await setStoredToken({
          platform: "facebook",
          accessToken,
          accountId: meJson.id,
          displayName: meJson.name || `Page ${meJson.id}`,
          avatarUrl: meJson.picture?.data?.url,
          authMethod: "token",
        });
        return NextResponse.json({ ok: true });
      }

      if (platform === "instagram") {
        if (accountId) {
          const url = new URL(`https://graph.facebook.com/v21.0/${accountId}`);
          url.searchParams.set("fields", "id,username,name,profile_picture_url");
          url.searchParams.set("access_token", accessToken);
          const res = await fetch(url);
          const json = (await res.json()) as {
            id?: string;
            username?: string;
            name?: string;
            profile_picture_url?: string;
            error?: { message?: string };
          };
          if (res.ok && json.id) {
            await setStoredToken({
              platform: "instagram",
              accessToken,
              accountId: json.id,
              displayName: json.name || json.username || `IG ${json.id}`,
              username: json.username,
              avatarUrl: json.profile_picture_url,
              authMethod: "token",
              apiBase: "facebook",
            });
            return NextResponse.json({ ok: true });
          }

          return NextResponse.json(
            {
              error:
                json.error?.message ||
                "Instagram Graph API could not verify this Account ID and token.",
            },
            { status: 401 }
          );
        }

        // Try direct Instagram Graph API /me (for Instagram Login tokens)
        const igMeUrl = new URL("https://graph.instagram.com/v21.0/me");
        igMeUrl.searchParams.set(
          "fields",
          "user_id,username,name,profile_picture_url"
        );
        igMeUrl.searchParams.set("access_token", accessToken);
        const igRes = await fetch(igMeUrl);
        const igJson = (await igRes.json()) as {
          user_id?: string;
          id?: string;
          username?: string;
          name?: string;
          profile_picture_url?: string;
          error?: { message?: string };
        };
        const resolvedId = igJson.user_id || igJson.id;
        if (igRes.ok && resolvedId) {
          await setStoredToken({
            platform: "instagram",
            accessToken,
            accountId: resolvedId,
            displayName: igJson.name || igJson.username || `IG ${resolvedId}`,
            username: igJson.username,
            avatarUrl: igJson.profile_picture_url,
            authMethod: "token",
            apiBase: "instagram",
          });
          return NextResponse.json({ ok: true });
        }

        // Try Meta /me/accounts to auto-discover linked instagram_business_account
        const fbAccountsUrl = new URL("https://graph.facebook.com/v21.0/me/accounts");
        fbAccountsUrl.searchParams.set(
          "fields",
          "id,name,access_token,instagram_business_account{id,username,name,profile_picture_url}"
        );
        fbAccountsUrl.searchParams.set("access_token", accessToken);
        const fbRes = await fetch(fbAccountsUrl);
        const fbJson = (await fbRes.json()) as {
          data?: Array<{
            id: string;
            name: string;
            access_token: string;
            instagram_business_account?: {
              id: string;
              username?: string;
              name?: string;
              profile_picture_url?: string;
            };
          }>;
        };
        const pageWithIg = fbJson.data?.find((p) => p.instagram_business_account);
        if (fbRes.ok && pageWithIg?.instagram_business_account) {
          const ig = pageWithIg.instagram_business_account;
          await setStoredToken({
            platform: "instagram",
            accessToken: pageWithIg.access_token || accessToken,
            accountId: ig.id,
            displayName: ig.name || ig.username || pageWithIg.name,
            username: ig.username,
            avatarUrl: ig.profile_picture_url,
            authMethod: "token",
            apiBase: "facebook",
          });
          return NextResponse.json({ ok: true });
        }

        return NextResponse.json(
          {
            error:
              igJson.error?.message ||
              "Could not verify Instagram token. Provide your Instagram Business Account ID or use an Instagram Login token.",
          },
          { status: 401 }
        );
      }
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Session update failed." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const platform = request.nextUrl.searchParams.get("platform") as PlatformId | null;
  if (!platform || !VALID_PLATFORMS.has(platform)) {
    return NextResponse.json({ error: "Invalid platform." }, { status: 400 });
  }
  await removeStoredToken(platform);
  if (platform === "facebook" || platform === "instagram") {
    await clearPendingMetaPages();
  }
  return NextResponse.json({ ok: true });
}
