"use client";

import React, { useState } from "react";
import {
  AuthSessionSummary,
  OAuthAppConfig,
  PLATFORM_CONFIG,
  PlatformId,
} from "@/lib/types";
import { PlatformBadgeIcon, PlatformMonogramBadge } from "./PlatformIcons";

interface SocialLoginPaneProps {
  session: AuthSessionSummary | null;
  loading: boolean;
  authNotice: { type: "success" | "error" | "info"; text: string } | null;
  onRefreshSession: () => Promise<void>;
  onDismissNotice: () => void;
  onClose?: () => void;
}

const PLATFORMS: PlatformId[] = ["instagram", "facebook", "twitter"];

const OAUTH_ROUTES: Record<PlatformId, string> = {
  instagram: "/api/auth/instagram/login",
  facebook: "/api/auth/meta/login?target=facebook",
  twitter: "/api/auth/twitter/login",
};

const LOGIN_BUTTON_STYLES: Record<PlatformId, string> = {
  instagram:
    "bg-[#6D08DF] hover:bg-[#5B05BD] text-white",
  facebook: "bg-[#1877F2] hover:bg-[#166FE5] text-white",
  twitter: "bg-[#141413] hover:bg-[#2B2B28] text-white",
};

export function SocialLoginPane({
  session,
  loading,
  authNotice,
  onRefreshSession,
  onDismissNotice,
  onClose,
}: SocialLoginPaneProps) {
  const [tokenOpenFor, setTokenOpenFor] = useState<PlatformId | null>(null);
  const [tokenValue, setTokenValue] = useState("");
  const [accountIdValue, setAccountIdValue] = useState("");
  const [submitting, setSubmitting] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [localSuccess, setLocalSuccess] = useState<string | null>(null);
  const [oauthSetupOpen, setOauthSetupOpen] = useState(false);

  const [metaAppId, setMetaAppId] = useState("");
  const [metaAppSecret, setMetaAppSecret] = useState("");
  const [metaConfigId, setMetaConfigId] = useState("");
  const [instagramAppId, setInstagramAppId] = useState("");
  const [instagramAppSecret, setInstagramAppSecret] = useState("");
  const [twitterClientId, setTwitterClientId] = useState("");
  const [twitterClientSecret, setTwitterClientSecret] = useState("");
  const [copiedUri, setCopiedUri] = useState<string | null>(null);

  const origin =
    typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";

  const handleCopy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedUri(value);
      setTimeout(() => setCopiedUri(null), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleOAuthLogin = (platform: PlatformId) => {
    setLocalError(null);
    setLocalSuccess(null);
    window.location.href = OAUTH_ROUTES[platform];
  };

  const handleDisconnect = async (platform: PlatformId) => {
    setSubmitting(`disconnect-${platform}`);
    setLocalError(null);
    setLocalSuccess(null);
    try {
      const res = await fetch(`/api/auth/session?platform=${platform}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        throw new Error(data.error || "Failed to disconnect account.");
      }
      await onRefreshSession();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Disconnect failed.");
    } finally {
      setSubmitting(null);
    }
  };

  const handleConnectToken = async (
    e: React.FormEvent,
    platform: PlatformId
  ) => {
    e.preventDefault();
    setLocalError(null);
    setLocalSuccess(null);
    if (!tokenValue.trim()) {
      setLocalError("Paste an access token first.");
      return;
    }

    setSubmitting(`token-${platform}`);
    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "connect-token",
          platform,
          accessToken: tokenValue.trim(),
          accountId: accountIdValue.trim() || undefined,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Token verification failed.");
      }
      setTokenValue("");
      setAccountIdValue("");
      setTokenOpenFor(null);
      setLocalSuccess(
        `${PLATFORM_CONFIG[platform].name} verified and connected.`
      );
      await onRefreshSession();
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : "Could not verify token."
      );
    } finally {
      setSubmitting(null);
    }
  };

  const handleSelectMetaPage = async (pageId: string) => {
    setSubmitting(`page-${pageId}`);
    setLocalError(null);
    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "select-meta-page",
          pageId,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not select page.");
      }
      setLocalSuccess("Connected Facebook Page & linked Instagram account.");
      await onRefreshSession();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Selection failed.");
    } finally {
      setSubmitting(null);
    }
  };

  const handleSaveOAuthApps = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting("save-oauth");
    setLocalError(null);
    setLocalSuccess(null);

    const payload: OAuthAppConfig = {
      ...(metaAppId.trim()
        ? { metaAppId: metaAppId.trim() }
        : session?.oauthAppSaved.metaAppId
          ? { metaAppId: session.oauthAppSaved.metaAppId }
          : {}),
      ...(metaAppSecret.trim() ? { metaAppSecret: metaAppSecret.trim() } : {}),
      ...(metaConfigId.trim()
        ? { metaConfigId: metaConfigId.trim() }
        : session?.oauthAppSaved.metaConfigId
          ? { metaConfigId: session.oauthAppSaved.metaConfigId }
          : {}),
      ...(instagramAppId.trim()
        ? { instagramAppId: instagramAppId.trim() }
        : session?.oauthAppSaved.instagramAppId
          ? { instagramAppId: session.oauthAppSaved.instagramAppId }
          : {}),
      ...(instagramAppSecret.trim()
        ? { instagramAppSecret: instagramAppSecret.trim() }
        : {}),
      ...(twitterClientId.trim()
        ? { twitterClientId: twitterClientId.trim() }
        : session?.oauthAppSaved.twitterClientId
          ? { twitterClientId: session.oauthAppSaved.twitterClientId }
          : {}),
      ...(twitterClientSecret.trim()
        ? { twitterClientSecret: twitterClientSecret.trim() }
        : {}),
    };

    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save-oauth-apps",
          oauthApps: payload,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not save OAuth app config.");
      }
      setMetaAppSecret("");
      setInstagramAppSecret("");
      setTwitterClientSecret("");
      setLocalSuccess("OAuth App credentials saved for this browser session.");
      setOauthSetupOpen(false);
      await onRefreshSession();
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : "Failed to save OAuth setup."
      );
    } finally {
      setSubmitting(null);
    }
  };

  const connectedCount = PLATFORMS.filter(
    (p) => session?.accounts[p]?.connected
  ).length;

  return (
    <aside
      id="social-login-pane"
      className="rounded-2xl border border-[#E6E2D8] bg-white p-5 space-y-4 shadow-[0_1px_3px_rgba(20,20,19,0.04)] h-fit lg:sticky lg:top-20"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-[#141413]">
              Connected accounts
            </h2>
            <span className="rounded-full border border-[#E6E2D8] bg-[#F5F3EE] px-2 py-0.5 text-[10px] font-semibold text-[#52504B]">
              {connectedCount}/3 live
            </span>
          </div>
          <p className="text-xs text-[#64625D] mt-0.5">
            Log in to Instagram, Facebook &amp; X to publish directly to your accounts.
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#E6E2D8] px-2 py-1 text-[11px] font-medium text-[#64625D] hover:bg-[#F5F3EE] hover:text-[#141413]"
          >
            Hide
          </button>
        )}
      </div>

      {authNotice && (
        <div
          className={`rounded-xl border px-3 py-2 text-xs flex items-start justify-between gap-2 ${
            authNotice.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : authNotice.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-[#D8B4FE] bg-[#FAF5FF] text-[#5B05BD]"
          }`}
        >
          <span>{authNotice.text}</span>
          <button
            type="button"
            onClick={onDismissNotice}
            className="text-[10px] opacity-75 hover:opacity-100 shrink-0 font-medium"
          >
            Dismiss
          </button>
        </div>
      )}

      {localError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          {localError}
        </div>
      )}

      {localSuccess && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          {localSuccess}
        </div>
      )}

      {/* Pending Meta Page Selection */}
      {session && session.pendingMetaPages.length > 0 && (
        <div className="rounded-xl border border-[#D8B4FE] bg-[#FAF5FF] p-3.5 space-y-2.5">
          <div className="text-xs font-semibold text-[#5B05BD]">
            Select Facebook Page to Connect
          </div>
          <p className="text-[11px] text-[#64625D]">
            Multiple Pages were found on your Meta account. Pick the Page (and its linked Instagram Business account) to post from:
          </p>
          <div className="space-y-2">
            {session.pendingMetaPages.map((page) => (
              <button
                key={page.pageId}
                type="button"
                disabled={submitting !== null}
                onClick={() => handleSelectMetaPage(page.pageId)}
                className="w-full flex items-center justify-between gap-2 rounded-lg border border-[#E6E2D8] bg-white px-3 py-2 text-left hover:border-[#6D08DF] transition"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#141413] truncate">
                    {page.pageName}
                  </div>
                  <div className="text-[10px] text-[#64625D] truncate">
                    {page.instagramUsername
                      ? `IG: @${page.instagramUsername}`
                      : "No linked Instagram Business account"}
                  </div>
                </div>
                <span className="text-[11px] font-semibold text-[#6D08DF] shrink-0">
                  {submitting === `page-${page.pageId}` ? "Connecting..." : "Use Page"}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Platform Login Cards */}
      <div className="space-y-3">
        {PLATFORMS.map((platform) => {
          const meta = PLATFORM_CONFIG[platform];
          const account = session?.accounts[platform] ?? null;
          const oauthReady = session?.oauthReady[platform] ?? false;
          const isTokenOpen = tokenOpenFor === platform;

          return (
            <div
              key={platform}
              className={`rounded-xl border p-3.5 space-y-3 transition ${
                account?.connected
                  ? "border-emerald-200 bg-emerald-50/40"
                  : "border-[#E6E2D8] bg-[#FAF9F6]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  {account?.avatarUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={account.avatarUrl}
                      alt={account.displayName}
                      className="w-8 h-8 rounded-lg object-cover border border-[#E6E2D8] shrink-0"
                    />
                  ) : (
                    <PlatformMonogramBadge platform={platform} className="w-8 h-8" />
                  )}

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-[#141413]">
                        {platform === "twitter" ? "X" : meta.name}
                      </span>
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          account?.connected ? "bg-emerald-500" : "bg-[#C7C2B6]"
                        }`}
                      />
                    </div>
                    {loading ? (
                      <div className="text-[11px] text-[#8E8A80]">Checking session…</div>
                    ) : account?.connected ? (
                      <div className="text-[11px] font-medium text-emerald-700 truncate">
                        {account.username
                          ? `@${account.username}`
                          : account.displayName}
                      </div>
                    ) : (
                      <div className="text-[11px] text-[#6E6B64]">Not logged in</div>
                    )}
                  </div>
                </div>

                {account?.connected ? (
                  account.authMethod === "env" ? (
                    <span className="rounded-md bg-[#EAE7DF] px-2 py-1 text-[10px] font-medium text-[#52504B]">
                      .env Active
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={submitting !== null}
                      onClick={() => handleDisconnect(platform)}
                      className="rounded-lg border border-[#DCD7CC] bg-white px-2.5 py-1 text-[11px] font-medium text-[#52504B] hover:border-rose-300 hover:text-rose-700 transition"
                    >
                      {submitting === `disconnect-${platform}`
                        ? "Logging out…"
                        : "Log out"}
                    </button>
                  )
                ) : (
                  <span className="rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                    Login required
                  </span>
                )}
              </div>

              {account?.connected && (
                <div className="flex items-center justify-between text-[10px] text-[#64625D] border-t border-[#E6E2D8] pt-2">
                  <span className="truncate">
                    {account.displayName} · ID: <span className="font-mono">{account.accountId}</span>
                  </span>
                  <span className="uppercase tracking-wider text-[#8E8A80] shrink-0 ml-2">
                    {account.authMethod}
                  </span>
                </div>
              )}

              {!account?.connected && (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => handleOAuthLogin(platform)}
                    className={`w-full inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${LOGIN_BUTTON_STYLES[platform]}`}
                  >
                    <PlatformBadgeIcon platform={platform} className="w-3.5 h-3.5" />
                    <span>
                      Log in with {platform === "twitter" ? "X" : meta.name}
                    </span>
                  </button>

                  {!oauthReady && (
                    <p className="text-[10px] text-[#64625D] leading-relaxed">
                      OAuth App ID not set yet —{" "}
                      <button
                        type="button"
                        onClick={() => setOauthSetupOpen(true)}
                        className="text-[#6D08DF] font-medium hover:underline"
                      >
                        configure OAuth App
                      </button>{" "}
                      or{" "}
                      <button
                        type="button"
                        onClick={() => {
                          setTokenOpenFor(isTokenOpen ? null : platform);
                          setTokenValue("");
                          setAccountIdValue("");
                          setLocalError(null);
                        }}
                        className="text-[#6D08DF] font-medium hover:underline"
                      >
                        connect with access token
                      </button>
                      .
                    </p>
                  )}

                  {oauthReady && (
                    <button
                      type="button"
                      onClick={() => {
                        setTokenOpenFor(isTokenOpen ? null : platform);
                        setTokenValue("");
                        setAccountIdValue("");
                        setLocalError(null);
                      }}
                      className="text-[10px] text-[#64625D] hover:text-[#141413] underline"
                    >
                      {isTokenOpen
                        ? "Hide access token form"
                        : "Or paste an Access Token directly"}
                    </button>
                  )}

                  {isTokenOpen && (
                    <form
                      onSubmit={(e) => handleConnectToken(e, platform)}
                      className="space-y-2 rounded-lg border border-[#E6E2D8] bg-white p-2.5"
                    >
                      <input
                        type="password"
                        value={tokenValue}
                        onChange={(e) => setTokenValue(e.target.value)}
                        placeholder={
                          platform === "twitter"
                            ? "X OAuth2 User Access Token (with tweet.write)"
                            : platform === "facebook"
                              ? "Facebook Page or User Access Token"
                              : "Instagram / Meta Access Token"
                        }
                        className="w-full rounded-lg border border-[#DCD7CC] bg-white px-2.5 py-1.5 text-[11px] text-[#141413] placeholder:text-[#9E9A90] focus:border-[#6D08DF] focus:outline-none"
                      />
                      {platform !== "twitter" && (
                        <input
                          type="text"
                          value={accountIdValue}
                          onChange={(e) => setAccountIdValue(e.target.value)}
                          placeholder={
                            platform === "facebook"
                              ? "Facebook Page ID (optional if auto-detected)"
                              : "Instagram Business Account ID (optional for IG token)"
                          }
                          className="w-full rounded-lg border border-[#DCD7CC] bg-white px-2.5 py-1.5 text-[11px] text-[#141413] placeholder:text-[#9E9A90] focus:border-[#6D08DF] focus:outline-none"
                        />
                      )}
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setTokenOpenFor(null)}
                          className="rounded-lg px-2 py-1 text-[11px] text-[#64625D] hover:text-[#141413]"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={submitting !== null}
                          className="rounded-lg bg-[#6D08DF] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#5B05BD] disabled:opacity-50"
                        >
                          {submitting === `token-${platform}`
                            ? "Verifying…"
                            : "Verify & Connect"}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* OAuth App Credentials & Callback URLs */}
      <div className="border-t border-[#E6E2D8] pt-3">
        <button
          type="button"
          onClick={() => setOauthSetupOpen((v) => !v)}
          className="w-full flex items-center justify-between text-xs font-semibold text-[#141413] hover:text-[#6D08DF]"
        >
          <span>OAuth App Setup (Client ID &amp; Secret)</span>
          <span className="text-[11px] font-medium text-[#64625D]">
            {oauthSetupOpen ? "Hide" : "Configure"}
          </span>
        </button>

        {oauthSetupOpen && (
          <form onSubmit={handleSaveOAuthApps} className="mt-3 space-y-3">
            <div className="rounded-lg border border-[#E6E2D8] bg-[#FAF9F6] p-2.5 space-y-1.5 text-[10px] text-[#64625D]">
              <div className="font-semibold text-[#141413]">
                Callback / Redirect URIs to register in your Developer Apps:
              </div>
              {[
                { label: "Meta (FB + IG)", uri: `${origin}/api/auth/meta/callback` },
                { label: "Instagram Login", uri: `${origin}/api/auth/instagram/callback` },
                { label: "X (Twitter)", uri: `${origin}/api/auth/twitter/callback` },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between gap-2 font-mono bg-white border border-[#E6E2D8] rounded px-2 py-1"
                >
                  <span className="truncate text-[#141413]">
                    {item.label}: {item.uri}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(item.uri)}
                    className="text-[#6D08DF] font-semibold hover:underline shrink-0"
                  >
                    {copiedUri === item.uri ? "Copied" : "Copy"}
                  </button>
                </div>
              ))}
            </div>

            <div className="space-y-2 text-[11px]">
              <div className="font-semibold text-[#141413]">
                Meta App (Facebook Pages &amp; IG Business)
              </div>
              <input
                type="text"
                value={metaAppId}
                onChange={(e) => setMetaAppId(e.target.value)}
                placeholder={
                  session?.oauthAppSaved.metaAppId
                    ? `Saved ID: ${session.oauthAppSaved.metaAppId}`
                    : "META_APP_ID"
                }
                className="w-full rounded-lg border border-[#DCD7CC] bg-white px-2.5 py-1.5 text-[#141413] placeholder:text-[#9E9A90] focus:border-[#6D08DF] focus:outline-none"
              />
              <input
                type="password"
                value={metaAppSecret}
                onChange={(e) => setMetaAppSecret(e.target.value)}
                placeholder={
                  session?.oauthAppSaved.hasMetaAppSecret
                    ? "META_APP_SECRET (saved — enter to replace)"
                    : "META_APP_SECRET"
                }
                className="w-full rounded-lg border border-[#DCD7CC] bg-white px-2.5 py-1.5 text-[#141413] placeholder:text-[#9E9A90] focus:border-[#6D08DF] focus:outline-none"
              />
              <input
                type="text"
                value={metaConfigId}
                onChange={(e) => setMetaConfigId(e.target.value)}
                placeholder={
                  session?.oauthAppSaved.metaConfigId
                    ? `Saved Config ID: ${session.oauthAppSaved.metaConfigId}`
                    : "META_LOGIN_CONFIG_ID (optional for FB Login for Business)"
                }
                className="w-full rounded-lg border border-[#DCD7CC] bg-white px-2.5 py-1.5 text-[#141413] placeholder:text-[#9E9A90] focus:border-[#6D08DF] focus:outline-none"
              />
            </div>

            <div className="space-y-2 text-[11px]">
              <div className="font-semibold text-[#141413]">
                Instagram App (Optional direct IG Login)
              </div>
              <input
                type="text"
                value={instagramAppId}
                onChange={(e) => setInstagramAppId(e.target.value)}
                placeholder={
                  session?.oauthAppSaved.instagramAppId
                    ? `Saved ID: ${session.oauthAppSaved.instagramAppId}`
                    : "INSTAGRAM_APP_ID"
                }
                className="w-full rounded-lg border border-[#DCD7CC] bg-white px-2.5 py-1.5 text-[#141413] placeholder:text-[#9E9A90] focus:border-[#6D08DF] focus:outline-none"
              />
              <input
                type="password"
                value={instagramAppSecret}
                onChange={(e) => setInstagramAppSecret(e.target.value)}
                placeholder={
                  session?.oauthAppSaved.hasInstagramAppSecret
                    ? "INSTAGRAM_APP_SECRET (saved — enter to replace)"
                    : "INSTAGRAM_APP_SECRET"
                }
                className="w-full rounded-lg border border-[#DCD7CC] bg-white px-2.5 py-1.5 text-[#141413] placeholder:text-[#9E9A90] focus:border-[#6D08DF] focus:outline-none"
              />
            </div>

            <div className="space-y-2 text-[11px]">
              <div className="font-semibold text-[#141413]">
                X (Twitter) OAuth 2.0 App
              </div>
              <input
                type="text"
                value={twitterClientId}
                onChange={(e) => setTwitterClientId(e.target.value)}
                placeholder={
                  session?.oauthAppSaved.twitterClientId
                    ? `Saved ID: ${session.oauthAppSaved.twitterClientId}`
                    : "TWITTER_CLIENT_ID"
                }
                className="w-full rounded-lg border border-[#DCD7CC] bg-white px-2.5 py-1.5 text-[#141413] placeholder:text-[#9E9A90] focus:border-[#6D08DF] focus:outline-none"
              />
              <input
                type="password"
                value={twitterClientSecret}
                onChange={(e) => setTwitterClientSecret(e.target.value)}
                placeholder={
                  session?.oauthAppSaved.hasTwitterClientSecret
                    ? "TWITTER_CLIENT_SECRET (saved — enter to replace)"
                    : "TWITTER_CLIENT_SECRET (optional for PKCE)"
                }
                className="w-full rounded-lg border border-[#DCD7CC] bg-white px-2.5 py-1.5 text-[#141413] placeholder:text-[#9E9A90] focus:border-[#6D08DF] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting !== null}
              className="w-full rounded-xl bg-[#6D08DF] px-3 py-2 text-xs font-semibold text-white hover:bg-[#5B05BD] disabled:opacity-50"
            >
              {submitting === "save-oauth" ? "Saving…" : "Save OAuth App Config"}
            </button>
          </form>
        )}
      </div>
    </aside>
  );
}
