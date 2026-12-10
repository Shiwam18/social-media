"use client";

import React, { useState } from "react";
import {
  AuthSessionSummary,
  OAuthAppConfig,
  PLATFORM_CONFIG,
  PlatformId,
} from "@/lib/types";
import { PlatformBadgeIcon } from "./PlatformIcons";

interface SocialLoginPaneProps {
  session: AuthSessionSummary | null;
  loading: boolean;
  authNotice: { type: "success" | "error" | "info"; text: string } | null;
  onRefreshSession: () => Promise<void>;
  onDismissNotice: () => void;
}

const PLATFORMS: PlatformId[] = ["instagram", "facebook", "twitter"];

const OAUTH_ROUTES: Record<PlatformId, string> = {
  instagram: "/api/auth/instagram/login",
  facebook: "/api/auth/meta/login?target=facebook",
  twitter: "/api/auth/twitter/login",
};

const LOGIN_BUTTON_STYLES: Record<PlatformId, string> = {
  instagram:
    "bg-gradient-to-r from-pink-600 via-rose-500 to-amber-500 hover:brightness-110 text-white",
  facebook: "bg-[#1877F2] hover:bg-[#166FE5] text-white",
  twitter: "bg-zinc-100 hover:bg-white text-zinc-950",
};

export function SocialLoginPane({
  session,
  loading,
  authNotice,
  onRefreshSession,
  onDismissNotice,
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
      className="rounded-2xl border border-zinc-800 bg-zinc-900/75 p-5 space-y-4 h-fit lg:sticky lg:top-24"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-zinc-100">
              Account Login Pane
            </h2>
            <span className="rounded-full border border-zinc-700 bg-zinc-800 px-2 py-0.5 text-[10px] font-medium text-zinc-300">
              {connectedCount}/3 Live
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-0.5">
            Log in to Instagram, Facebook &amp; X to publish real posts directly to your accounts.
          </p>
        </div>
      </div>

      {authNotice && (
        <div
          className={`rounded-xl border px-3 py-2 text-xs flex items-start justify-between gap-2 ${
            authNotice.type === "error"
              ? "border-rose-500/30 bg-rose-500/10 text-rose-200"
              : authNotice.type === "success"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                : "border-indigo-500/30 bg-indigo-500/10 text-indigo-200"
          }`}
        >
          <span>{authNotice.text}</span>
          <button
            type="button"
            onClick={onDismissNotice}
            className="text-[10px] opacity-75 hover:opacity-100 shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {localError && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
          {localError}
        </div>
      )}

      {localSuccess && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
          {localSuccess}
        </div>
      )}

      {/* Pending Meta Page Selection */}
      {session && session.pendingMetaPages.length > 0 && (
        <div className="rounded-xl border border-indigo-500/40 bg-indigo-950/30 p-3.5 space-y-2.5">
          <div className="text-xs font-semibold text-indigo-200">
            Select Facebook Page to Connect
          </div>
          <p className="text-[11px] text-zinc-400">
            Multiple Pages were found on your Meta account. Pick the Page (and its linked Instagram Business account) to post from:
          </p>
          <div className="space-y-2">
            {session.pendingMetaPages.map((page) => (
              <button
                key={page.pageId}
                type="button"
                disabled={submitting !== null}
                onClick={() => handleSelectMetaPage(page.pageId)}
                className="w-full flex items-center justify-between gap-2 rounded-lg border border-zinc-700 bg-zinc-900/90 px-3 py-2 text-left hover:border-indigo-400 transition"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-zinc-100 truncate">
                    {page.pageName}
                  </div>
                  <div className="text-[10px] text-zinc-400 truncate">
                    {page.instagramUsername
                      ? `IG: @${page.instagramUsername}`
                      : "No linked Instagram Business account"}
                  </div>
                </div>
                <span className="text-[11px] font-semibold text-indigo-300 shrink-0">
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
                  ? "border-emerald-500/35 bg-emerald-950/15"
                  : "border-zinc-800 bg-zinc-950/70"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  {account?.avatarUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={account.avatarUrl}
                      alt={account.displayName}
                      className="w-8 h-8 rounded-full object-cover border border-zinc-700 shrink-0"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center shrink-0">
                      <PlatformBadgeIcon platform={platform} className="w-4 h-4 text-zinc-200" />
                    </div>
                  )}

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-zinc-100">
                        {meta.name}
                      </span>
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          account?.connected ? "bg-emerald-400" : "bg-zinc-600"
                        }`}
                      />
                    </div>
                    {loading ? (
                      <div className="text-[11px] text-zinc-500">Checking session…</div>
                    ) : account?.connected ? (
                      <div className="text-[11px] text-emerald-300 truncate">
                        {account.username
                          ? `@${account.username}`
                          : account.displayName}
                      </div>
                    ) : (
                      <div className="text-[11px] text-zinc-500">Not logged in</div>
                    )}
                  </div>
                </div>

                {account?.connected ? (
                  account.authMethod === "env" ? (
                    <span className="rounded-md bg-zinc-800 px-2 py-1 text-[10px] font-medium text-zinc-300">
                      .env Active
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={submitting !== null}
                      onClick={() => handleDisconnect(platform)}
                      className="rounded-lg border border-zinc-700 px-2.5 py-1 text-[11px] font-medium text-zinc-300 hover:border-rose-500/50 hover:text-rose-300 transition"
                    >
                      {submitting === `disconnect-${platform}`
                        ? "Logging out…"
                        : "Log out"}
                    </button>
                  )
                ) : (
                  <span className="rounded-md bg-amber-500/10 border border-amber-500/25 px-2 py-0.5 text-[10px] font-medium text-amber-300">
                    Login required
                  </span>
                )}
              </div>

              {account?.connected && (
                <div className="flex items-center justify-between text-[10px] text-zinc-400 border-t border-zinc-800/70 pt-2">
                  <span className="truncate">
                    {account.displayName} · ID: <span className="font-mono">{account.accountId}</span>
                  </span>
                  <span className="uppercase tracking-wider text-zinc-500 shrink-0 ml-2">
                    {account.authMethod}
                  </span>
                </div>
              )}

              {!account?.connected && (
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleOAuthLogin(platform)}
                      className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${LOGIN_BUTTON_STYLES[platform]}`}
                    >
                      <PlatformBadgeIcon platform={platform} className="w-3.5 h-3.5" />
                      <span>Log in with {meta.name}</span>
                    </button>
                  </div>

                  {!oauthReady && (
                    <p className="text-[10px] text-zinc-400 leading-relaxed">
                      OAuth App ID not set yet —{" "}
                      <button
                        type="button"
                        onClick={() => setOauthSetupOpen(true)}
                        className="text-indigo-400 hover:underline"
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
                        className="text-indigo-400 hover:underline"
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
                      className="text-[10px] text-zinc-400 hover:text-zinc-200 underline"
                    >
                      {isTokenOpen
                        ? "Hide access token form"
                        : "Or paste an Access Token directly"}
                    </button>
                  )}

                  {isTokenOpen && (
                    <form
                      onSubmit={(e) => handleConnectToken(e, platform)}
                      className="space-y-2 rounded-lg border border-zinc-800 bg-zinc-900/90 p-2.5"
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
                        className="w-full rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-[11px] text-zinc-100 placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none"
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
                          className="w-full rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-[11px] text-zinc-100 placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none"
                        />
                      )}
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setTokenOpenFor(null)}
                          className="rounded-md px-2 py-1 text-[11px] text-zinc-400 hover:text-zinc-200"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={submitting !== null}
                          className="rounded-md bg-indigo-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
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
      <div className="border-t border-zinc-800 pt-3">
        <button
          type="button"
          onClick={() => setOauthSetupOpen((v) => !v)}
          className="w-full flex items-center justify-between text-xs font-medium text-zinc-300 hover:text-zinc-100"
        >
          <span>OAuth App Setup (Client ID &amp; Secret)</span>
          <span className="text-[11px] text-zinc-500">
            {oauthSetupOpen ? "Hide" : "Configure"}
          </span>
        </button>

        {oauthSetupOpen && (
          <form onSubmit={handleSaveOAuthApps} className="mt-3 space-y-3">
            <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-2.5 space-y-1.5 text-[10px] text-zinc-400">
              <div className="font-semibold text-zinc-300">
                Callback / Redirect URIs to register in your Developer Apps:
              </div>
              {[
                { label: "Meta (FB + IG)", uri: `${origin}/api/auth/meta/callback` },
                { label: "Instagram Login", uri: `${origin}/api/auth/instagram/callback` },
                { label: "X (Twitter)", uri: `${origin}/api/auth/twitter/callback` },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between gap-2 font-mono bg-zinc-900 rounded px-2 py-1"
                >
                  <span className="truncate text-zinc-300">
                    {item.label}: {item.uri}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(item.uri)}
                    className="text-indigo-400 hover:underline shrink-0"
                  >
                    {copiedUri === item.uri ? "Copied" : "Copy"}
                  </button>
                </div>
              ))}
            </div>

            <div className="space-y-2 text-[11px]">
              <div className="font-medium text-zinc-300">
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
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-zinc-100 placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none"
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
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-zinc-100 placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="space-y-2 text-[11px]">
              <div className="font-medium text-zinc-300">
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
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-zinc-100 placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none"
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
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-zinc-100 placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="space-y-2 text-[11px]">
              <div className="font-medium text-zinc-300">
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
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-zinc-100 placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none"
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
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-zinc-100 placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting !== null}
              className="w-full rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {submitting === "save-oauth" ? "Saving…" : "Save OAuth App Config"}
            </button>
          </form>
        )}
      </div>
    </aside>
  );
}
