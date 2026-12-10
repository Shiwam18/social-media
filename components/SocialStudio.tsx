"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import {
  ApiCredentials,
  AuthSessionSummary,
  PLATFORM_CONFIG,
  PlatformId,
  SocialPublishResult,
} from "@/lib/types";
import { AccountSettingsModal } from "./AccountSettingsModal";
import { AiModePanel } from "./AiModePanel";
import { ManualModePanel } from "./ManualModePanel";
import {
  PlatformBadgeIcon,
  SettingsIcon,
  SparklesIcon,
  WandIcon,
} from "./PlatformIcons";
import { PublishResultsPanel } from "./PublishResultsPanel";
import { SocialLoginPane } from "./SocialLoginPane";

type StudioMode = "ai" | "manual";

interface ServerEnvStatus {
  ai: { openaiConfigured: boolean; geminiConfigured: boolean };
  platforms: {
    instagramConfigured: boolean;
    facebookConfigured: boolean;
    twitterConfigured: boolean;
  };
}

const STORAGE_KEY = "social_poster_credentials_v1";
const STORAGE_EVENT = "social_poster_credentials_change";
const PLATFORMS: PlatformId[] = ["instagram", "facebook", "twitter"];

function subscribeCredentials(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(STORAGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(STORAGE_EVENT, callback);
  };
}

function getCredentialsSnapshot(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? "{}";
  } catch {
    return "{}";
  }
}

function getServerCredentialsSnapshot(): string {
  return "{}";
}

export function SocialStudio() {
  const [mode, setMode] = useState<StudioMode>("ai");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [loginPaneOpen, setLoginPaneOpen] = useState(true);
  const [serverStatus, setServerStatus] = useState<ServerEnvStatus | null>(null);
  const [session, setSession] = useState<AuthSessionSummary | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [authNotice, setAuthNotice] = useState<{
    type: "success" | "error" | "info";
    text: string;
  } | null>(null);
  const [publishResults, setPublishResults] = useState<SocialPublishResult[]>([]);

  const credentialsRaw = useSyncExternalStore(
    subscribeCredentials,
    getCredentialsSnapshot,
    getServerCredentialsSnapshot
  );

  const credentials = useMemo<ApiCredentials>(() => {
    try {
      return JSON.parse(credentialsRaw) as ApiCredentials;
    } catch {
      return {};
    }
  }, [credentialsRaw]);

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/session", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as AuthSessionSummary;
        setSession(data);
      }
    } catch {
      // Ignore network fetch failure
    } finally {
      setSessionLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    fetch("/api/status")
      .then((res) => res.json())
      .then((data: ServerEnvStatus) => {
        if (!cancelled) setServerStatus(data);
      })
      .catch(() => {
        if (!cancelled) setServerStatus(null);
      });

    fetch("/api/auth/session", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AuthSessionSummary | null) => {
        if (cancelled) return;
        if (data) setSession(data);
        setSessionLoading(false);

        const params = new URLSearchParams(window.location.search);
        const authProvider = params.get("auth");
        const status = params.get("status");
        const oauthError = params.get("error");
        if (authProvider || status || oauthError) {
          setLoginPaneOpen(true);
          if (oauthError) {
            setAuthNotice({ type: "error", text: oauthError });
          } else if (status === "select_page") {
            setAuthNotice({
              type: "info",
              text: "Meta login succeeded — select which Facebook Page & Instagram account to post from below.",
            });
          } else if (status === "connected") {
            setAuthNotice({
              type: "success",
              text: `Connected your ${authProvider === "twitter" ? "X" : authProvider === "instagram" ? "Instagram" : "Meta"} account.`,
            });
          }
          window.history.replaceState({}, "", window.location.pathname);
        }
      })
      .catch(() => {
        if (!cancelled) setSessionLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleCredentialsChange = (next: ApiCredentials) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event(STORAGE_EVENT));
    } catch {
      // Ignore storage write errors
    }
  };

  const handlePublishComplete = (batch: SocialPublishResult[]) => {
    setPublishResults((prev) => [...batch, ...prev]);
  };

  const handleRequireLogin = () => {
    setLoginPaneOpen(true);
    const el = document.getElementById("social-login-pane");
    el?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const hasAiKeys = Boolean(
    credentials.openaiApiKey ||
      credentials.geminiApiKey ||
      serverStatus?.ai.openaiConfigured ||
      serverStatus?.ai.geminiConfigured
  );

  const connectedCount = PLATFORMS.filter(
    (p) => session?.accounts[p]?.connected
  ).length;

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans">
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white shadow-md shadow-indigo-950/50">
              <SparklesIcon className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-zinc-100">
                OneClick Social Studio
              </h1>
              <p className="text-xs text-zinc-400">
                Live multi-platform publishing to Instagram, Facebook &amp; X
              </p>
            </div>
          </div>

          {/* Mode Switcher */}
          <div className="flex items-center rounded-xl border border-zinc-800 bg-zinc-900 p-1">
            <button
              type="button"
              onClick={() => setMode("ai")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                mode === "ai"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <SparklesIcon className="w-3.5 h-3.5" />
              AI Mode
            </button>
            <button
              type="button"
              onClick={() => setMode("manual")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                mode === "manual"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <WandIcon className="w-3.5 h-3.5" />
              Manual Mode
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Live Account Status Pills */}
            <div className="hidden md:flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900/80 px-2.5 py-1.5">
              {PLATFORMS.map((p) => {
                const acct = session?.accounts[p];
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={handleRequireLogin}
                    title={
                      acct?.connected
                        ? `${PLATFORM_CONFIG[p].name}: ${acct.username ? `@${acct.username}` : acct.displayName}`
                        : `Log in to ${PLATFORM_CONFIG[p].name}`
                    }
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-medium hover:bg-zinc-800 transition"
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        acct?.connected ? "bg-emerald-400" : "bg-amber-400"
                      }`}
                    />
                    <PlatformBadgeIcon platform={p} className="w-3 h-3 text-zinc-300" />
                    <span className="text-zinc-300 max-w-[85px] truncate">
                      {acct?.connected
                        ? acct.username
                          ? `@${acct.username}`
                          : acct.displayName
                        : "Log in"}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setLoginPaneOpen((v) => !v)}
              className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                loginPaneOpen
                  ? "border-indigo-500/60 bg-indigo-500/15 text-indigo-200"
                  : "border-zinc-800 bg-zinc-900 text-zinc-200 hover:border-zinc-700 hover:bg-zinc-800"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  connectedCount === 3
                    ? "bg-emerald-400"
                    : connectedCount > 0
                      ? "bg-indigo-400"
                      : "bg-amber-400"
                }`}
              />
              <span>
                {loginPaneOpen ? "Hide Login Pane" : `Login Pane (${connectedCount}/3)`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-zinc-700 hover:bg-zinc-800 transition"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  hasAiKeys ? "bg-emerald-400" : "bg-zinc-500"
                }`}
              />
              <SettingsIcon className="w-3.5 h-3.5" />
              <span>AI Keys</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div
          className={`grid gap-8 ${
            loginPaneOpen ? "lg:grid-cols-[1fr_360px] items-start" : ""
          }`}
        >
          <div className="space-y-8 min-w-0">
            {mode === "ai" ? (
              <AiModePanel
                credentials={credentials}
                connectedAccounts={session?.accounts}
                onRequireLogin={handleRequireLogin}
                onPublishComplete={handlePublishComplete}
              />
            ) : (
              <ManualModePanel
                credentials={credentials}
                connectedAccounts={session?.accounts}
                onRequireLogin={handleRequireLogin}
                onPublishComplete={handlePublishComplete}
              />
            )}

            <PublishResultsPanel
              results={publishResults}
              onClear={() => setPublishResults([])}
            />
          </div>

          {loginPaneOpen && (
            <SocialLoginPane
              session={session}
              loading={sessionLoading}
              authNotice={authNotice}
              onRefreshSession={refreshSession}
              onDismissNotice={() => setAuthNotice(null)}
            />
          )}
        </div>
      </main>

      <AccountSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        credentials={credentials}
        onChange={handleCredentialsChange}
        serverStatus={serverStatus}
      />

      <footer className="border-t border-zinc-900 py-5 text-center text-xs text-zinc-500">
        <Link
          href="/privacy-policy"
          className="hover:text-zinc-300 underline underline-offset-4"
        >
          Privacy Policy
        </Link>
      </footer>
    </div>
  );
}
