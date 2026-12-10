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
  PlatformId,
  SocialPublishResult,
} from "@/lib/types";
import { AccountSettingsModal } from "./AccountSettingsModal";
import { AiModePanel } from "./AiModePanel";
import { ManualModePanel } from "./ManualModePanel";
import { PlatformBadgeIcon, SettingsIcon } from "./PlatformIcons";
import { PublishResultsPanel } from "./PublishResultsPanel";
import { SocialLoginPane } from "./SocialLoginPane";

type StudioMode = "ai" | "manual";

interface ServerEnvStatus {
  databaseConfigured?: boolean;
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

    fetch("/api/social/history", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { logs?: SocialPublishResult[] } | null) => {
        if (!cancelled && data?.logs && data.logs.length > 0) {
          setPublishResults(data.logs);
        }
      })
      .catch(() => {
        // Ignore history fetch failure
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

  const handleClearPublishLogs = () => {
    setPublishResults([]);
    fetch("/api/social/history", { method: "DELETE" }).catch(() => {
      // Ignore delete error
    });
  };

  const handleRequireLogin = () => {
    setLoginPaneOpen(true);
    setTimeout(() => {
      const el = document.getElementById("social-login-pane");
      el?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 50);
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
    <div className="min-h-screen flex flex-col bg-[#F5F3EE] text-[#141413] font-sans">
      {/* Top Navbar matching Onepost */}
      <header className="sticky top-0 z-30 border-b border-[#E6E2D8] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#6D08DF] text-white shadow-sm">
              <span className="h-2.5 w-2.5 rounded-full bg-white" />
            </div>
            <span className="text-base font-bold tracking-tight text-[#141413]">
              Onepost
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setLoginPaneOpen((v) => !v)}
              className="inline-flex items-center gap-2.5 rounded-xl border border-[#E6E2D8] bg-[#FAF9F6] px-3 py-1.5 text-xs font-medium text-[#52504B] hover:border-[#D5CFC2] hover:text-[#141413] transition"
            >
              <span className="flex items-center gap-1.5">
                {PLATFORMS.map((p) => {
                  const connected = Boolean(session?.accounts[p]?.connected);
                  return (
                    <span
                      key={p}
                      className={`inline-flex h-5 w-5 items-center justify-center rounded-md transition ${
                        connected
                          ? p === "instagram"
                            ? "bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white"
                            : p === "facebook"
                              ? "bg-[#1877F2] text-white"
                              : "bg-[#141413] text-white"
                          : "bg-[#EAE7DF] text-[#8E8A80]"
                      }`}
                    >
                      <PlatformBadgeIcon platform={p} className="w-3 h-3" />
                    </span>
                  );
                })}
              </span>
              <span>
                {connectedCount} {connectedCount === 1 ? "account" : "accounts"} connected
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6E2D8] bg-[#FAF9F6] px-3 py-1.5 text-xs font-medium text-[#52504B] hover:border-[#D5CFC2] hover:text-[#141413] transition"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  hasAiKeys ? "bg-emerald-500" : "bg-[#B8B3A8]"
                }`}
              />
              <SettingsIcon className="w-3.5 h-3.5" />
              <span>AI Keys</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-9 sm:px-6">
        {/* Centered Mode Switcher */}
        <div className="flex justify-center mb-8">
          <div className="inline-flex items-center rounded-xl bg-[#EAE7DF] p-1">
            <button
              type="button"
              onClick={() => setMode("ai")}
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
                mode === "ai"
                  ? "bg-white text-[#141413] shadow-sm"
                  : "text-[#64625D] hover:text-[#141413]"
              }`}
            >
              AI mode
            </button>
            <button
              type="button"
              onClick={() => setMode("manual")}
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
                mode === "manual"
                  ? "bg-white text-[#141413] shadow-sm"
                  : "text-[#64625D] hover:text-[#141413]"
              }`}
            >
              Manual mode
            </button>
          </div>
        </div>

        <div
          className={`grid gap-8 ${
            loginPaneOpen
              ? "lg:grid-cols-[1fr_360px] items-start"
              : "max-w-3xl mx-auto"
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
              onClear={handleClearPublishLogs}
            />
          </div>

          {loginPaneOpen && (
            <SocialLoginPane
              session={session}
              loading={sessionLoading}
              authNotice={authNotice}
              onRefreshSession={refreshSession}
              onDismissNotice={() => setAuthNotice(null)}
              onClose={() => setLoginPaneOpen(false)}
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

      <footer className="border-t border-[#E6E2D8] py-5 text-center text-xs text-[#6E6B64]">
        <Link
          href="/privacy-policy"
          className="hover:text-[#141413] underline underline-offset-4"
        >
          Privacy Policy
        </Link>
      </footer>
    </div>
  );
}
