"use client";

import React from "react";
import { ApiCredentials } from "@/lib/types";

interface ServerEnvStatus {
  ai: { openaiConfigured: boolean; geminiConfigured: boolean };
  platforms: {
    instagramConfigured: boolean;
    facebookConfigured: boolean;
    twitterConfigured: boolean;
  };
}

interface AccountSettingsModalProps {
  open: boolean;
  onClose: () => void;
  credentials: ApiCredentials;
  onChange: (next: ApiCredentials) => void;
  serverStatus: ServerEnvStatus | null;
}

const FIELDS: Array<{
  key: keyof ApiCredentials;
  label: string;
  placeholder: string;
}> = [
  {
    key: "openaiApiKey",
    label: "OpenAI API Key (GPT-4o mini + DALL·E 3)",
    placeholder: "sk-...",
  },
  {
    key: "geminiApiKey",
    label: "Google Gemini API Key (Gemini 2.0 Flash)",
    placeholder: "AIza...",
  },
];

export function AccountSettingsModal({
  open,
  onClose,
  credentials,
  onChange,
  serverStatus,
}: AccountSettingsModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-xl rounded-2xl border border-zinc-800 bg-zinc-950 text-zinc-100 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold">AI Provider Keys</h2>
            <p className="text-xs text-zinc-400">
              Add OpenAI or Gemini keys for AI copy &amp; image generation (stored in your browser). Use the Login Pane to connect Instagram, Facebook, and X.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
          >
            Close
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto px-6 py-5 space-y-5">
          {serverStatus && (
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3.5 text-xs">
              <div className="font-medium text-zinc-200 mb-2">
                Server `.env.local` Detection
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  { label: "OpenAI", ok: serverStatus.ai.openaiConfigured },
                  { label: "Gemini", ok: serverStatus.ai.geminiConfigured },
                  {
                    label: "Instagram Env",
                    ok: serverStatus.platforms.instagramConfigured,
                  },
                  {
                    label: "Facebook Env",
                    ok: serverStatus.platforms.facebookConfigured,
                  },
                  {
                    label: "X Env",
                    ok: serverStatus.platforms.twitterConfigured,
                  },
                ].map((item) => (
                  <span
                    key={item.label}
                    className={`rounded-full px-2.5 py-0.5 font-medium ${
                      item.ok
                        ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                        : "bg-zinc-800 text-zinc-400 border border-zinc-700"
                    }`}
                  >
                    {item.label}: {item.ok ? "Configured" : "Not in .env"}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {FIELDS.map((field) => (
              <label key={field.key} className="block space-y-1.5">
                <span className="block text-xs font-medium text-zinc-300">
                  {field.label}
                </span>
                <input
                  type="password"
                  value={credentials[field.key] ?? ""}
                  onChange={(e) =>
                    onChange({
                      ...credentials,
                      [field.key]: e.target.value,
                    })
                  }
                  placeholder={field.placeholder}
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none"
                />
              </label>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-zinc-800 bg-zinc-900/50 px-6 py-3.5">
          <button
            type="button"
            onClick={() => onChange({})}
            className="text-xs text-zinc-400 hover:text-rose-400"
          >
            Clear AI keys
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            Save &amp; Continue
          </button>
        </div>
      </div>
    </div>
  );
}
