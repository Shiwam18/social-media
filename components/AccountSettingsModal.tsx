"use client";

import React from "react";
import { ApiCredentials } from "@/lib/types";

interface ServerEnvStatus {
  databaseConfigured?: boolean;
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
    label: "OpenAI API Key (GPT-4o mini + DALL·E 3 images)",
    placeholder: "sk-...",
  },
  {
    key: "geminiApiKey",
    label: "Google Gemini API Key (Gemini 2.0 Flash copy)",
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
      <div className="w-full max-w-xl rounded-2xl border border-[#E6E2D8] bg-white text-[#141413] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#E6E2D8] px-6 py-4">
          <div>
            <h2 className="text-lg font-bold">AI Provider Keys</h2>
            <p className="text-xs text-[#64625D]">
              Add an OpenAI key for DALL·E 3 image generation + GPT-4o mini copy, or a Gemini key for text copy (saved in your browser).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#DCD7CC] px-3 py-1.5 text-xs font-medium text-[#52504B] hover:bg-[#F5F3EE]"
          >
            Close
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto px-6 py-5 space-y-5">
          {serverStatus && (
            <div className="rounded-xl border border-[#E6E2D8] bg-[#FAF9F6] p-3.5 text-xs">
              <div className="font-semibold text-[#141413] mb-2">
                Server Environment Status
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  { label: "Neon DB", ok: Boolean(serverStatus.databaseConfigured) },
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
                        ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                        : "bg-[#EAE7DF] text-[#64625D] border border-[#DCD7CC]"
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
                <span className="block text-xs font-semibold text-[#141413]">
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
                  className="w-full rounded-xl border border-[#DCD7CC] bg-white px-3 py-2 text-xs text-[#141413] placeholder:text-[#9E9A90] focus:border-[#6D08DF] focus:outline-none"
                />
              </label>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[#E6E2D8] bg-[#FAF9F6] px-6 py-3.5">
          <button
            type="button"
            onClick={() => onChange({})}
            className="text-xs text-[#64625D] hover:text-rose-700"
          >
            Clear AI keys
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#6D08DF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5B05BD]"
          >
            Save &amp; Continue
          </button>
        </div>
      </div>
    </div>
  );
}
