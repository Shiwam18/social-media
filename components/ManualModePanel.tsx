"use client";

import React, { useState } from "react";
import { publishBatchToPlatforms } from "@/lib/client-publish";
import { analyzeUploadedMedia } from "@/lib/image-analyzer";
import {
  ApiCredentials,
  ConnectedAccount,
  ManualPlatformConfig,
  MediaType,
  PLATFORM_CONFIG,
  PlatformId,
  SocialPublishRequest,
  SocialPublishResult,
} from "@/lib/types";
import {
  PlatformBadgeIcon,
  SendIcon,
  UploadIcon,
  WandIcon,
} from "./PlatformIcons";

const PLATFORMS: PlatformId[] = ["instagram", "facebook", "twitter"];

const INITIAL_PLATFORM_STATE: Record<PlatformId, ManualPlatformConfig> = {
  instagram: {
    enabled: true,
    mediaType: "image",
    mediaUrl: "",
    mediaName: "",
    mediaMime: "",
  },
  facebook: {
    enabled: true,
    mediaType: "image",
    mediaUrl: "",
    mediaName: "",
    mediaMime: "",
  },
  twitter: {
    enabled: true,
    mediaType: "no-image",
    mediaUrl: "",
    mediaName: "",
    mediaMime: "",
  },
};

interface ManualModePanelProps {
  credentials: ApiCredentials;
  connectedAccounts?: Record<PlatformId, ConnectedAccount | null>;
  onRequireLogin: () => void;
  onPublishComplete: (results: SocialPublishResult[]) => void;
}

export function ManualModePanel({
  credentials,
  connectedAccounts,
  onRequireLogin,
  onPublishComplete,
}: ManualModePanelProps) {
  const [platformConfigs, setPlatformConfigs] = useState<
    Record<PlatformId, ManualPlatformConfig>
  >(INITIAL_PLATFORM_STATE);
  const [postText, setPostText] = useState("");
  const [captionHint, setCaptionHint] = useState("");
  const [aiTone, setAiTone] = useState("engaging");
  const [assisting, setAssisting] = useState<string | null>(null);
  const [assistProvider, setAssistProvider] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateConfig = (
    platform: PlatformId,
    patch: Partial<ManualPlatformConfig>
  ) => {
    setPlatformConfigs((prev) => ({
      ...prev,
      [platform]: { ...prev[platform], ...patch },
    }));
  };

  const handleFileUpload = async (platform: PlatformId, file?: File) => {
    if (!file) return;
    setError(null);
    const analyzed = await analyzeUploadedMedia(file);
    const inferredType: MediaType = file.type.startsWith("video/")
      ? "video"
      : "image";
    updateConfig(platform, {
      mediaType: inferredType,
      mediaUrl: analyzed.dataUrl,
      mediaName: analyzed.name,
      mediaMime: analyzed.mime,
      imageSummary: analyzed.summary,
    });
  };

  const applyMediaToAll = (sourcePlatform: PlatformId) => {
    const src = platformConfigs[sourcePlatform];
    setPlatformConfigs((prev) => {
      const next = { ...prev };
      for (const p of PLATFORMS) {
        if (next[p].enabled) {
          next[p] = {
            ...next[p],
            mediaType: src.mediaType,
            mediaUrl: src.mediaUrl,
            mediaName: src.mediaName,
            mediaMime: src.mediaMime,
            imageSummary: src.imageSummary,
          };
        }
      }
      return next;
    });
  };

  const firstUploadedImage = PLATFORMS.map((p) => platformConfigs[p]).find(
    (cfg) =>
      cfg.enabled &&
      cfg.mediaType === "image" &&
      Boolean(cfg.mediaUrl)
  );

  const handleInlineGenerate = async (
    source: "initial-text" | "caption" | "image"
  ) => {
    setError(null);

    if (source === "image" && !firstUploadedImage) {
      setError("Upload an image on at least one enabled platform first to generate text from it.");
      return;
    }
    if (source === "caption" && !captionHint.trim() && !postText.trim()) {
      setError("Enter a short caption or topic hint inside the composer bar first.");
      return;
    }
    if (source === "initial-text" && !postText.trim()) {
      setError("Type a few initial words in the post box so AI can expand them.");
      return;
    }

    setAssisting(source);
    try {
      const res = await fetch("/api/ai/assist-text", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source,
          initialText: postText,
          captionHint,
          imageSummary: firstUploadedImage?.imageSummary,
          imageDataUrl: firstUploadedImage?.mediaUrl,
          tone: aiTone,
          credentials,
        }),
      });
      const data = (await res.json()) as {
        text?: string;
        provider?: string;
        error?: string;
      };
      if (!res.ok || !data.text) {
        throw new Error(data.error || "Could not generate post text.");
      }
      setPostText(data.text);
      setAssistProvider(data.provider ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Text generation failed.");
    } finally {
      setAssisting(null);
    }
  };

  const enabledPlatforms = PLATFORMS.filter((p) => platformConfigs[p].enabled);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (enabledPlatforms.length === 0) {
      setError("Enable at least one platform (Instagram, Facebook, or X) before posting.");
      return;
    }
    if (!postText.trim()) {
      setError("Write a post or use the inline AI generator before hitting post.");
      return;
    }

    for (const p of enabledPlatforms) {
      const cfg = platformConfigs[p];
      if (cfg.mediaType !== "no-image" && !cfg.mediaUrl.trim()) {
        setError(
          `${PLATFORM_CONFIG[p].name} is set to "${cfg.mediaType}" — please upload a file, paste a media URL, or switch the select box to "no-image".`
        );
        return;
      }
    }

    const missingAuth = enabledPlatforms.filter(
      (p) => !connectedAccounts?.[p]?.connected
    );
    if (missingAuth.length > 0) {
      setError(
        `Please log in to ${missingAuth
          .map((p) => PLATFORM_CONFIG[p].name)
          .join(", ")} in the Account Login Pane before posting.`
      );
      onRequireLogin();
      return;
    }

    setPublishing(true);
    try {
      const requests: SocialPublishRequest[] = enabledPlatforms.map((platform) => {
        const cfg = platformConfigs[platform];
        return {
          platform,
          text: postText,
          mediaType: cfg.mediaType,
          mediaUrl: cfg.mediaType === "no-image" ? undefined : cfg.mediaUrl,
          mediaName: cfg.mediaType === "no-image" ? undefined : cfg.mediaName,
          mode: "manual",
          credentials,
        };
      });

      const results = await publishBatchToPlatforms(requests);
      onPublishComplete(results);
    } finally {
      setPublishing(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Per-Platform Media Type Select Boxes & Uploads */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-zinc-100">
            1. Platform Media Configuration
          </h2>
          <p className="text-xs text-zinc-400">
            Choose <span className="text-zinc-200 font-medium">image</span>,{" "}
            <span className="text-zinc-200 font-medium">video</span>, or{" "}
            <span className="text-zinc-200 font-medium">no-image</span> individually for Instagram, Facebook, and X (Twitter).
          </p>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          {PLATFORMS.map((platform) => {
            const meta = PLATFORM_CONFIG[platform];
            const cfg = platformConfigs[platform];
            const account = connectedAccounts?.[platform];
            const handleLabel = account?.connected
              ? account.username
                ? `@${account.username}`
                : account.displayName
              : "Not logged in";

            return (
              <div
                key={platform}
                className={`rounded-2xl border p-4 space-y-3.5 transition ${
                  cfg.enabled
                    ? "border-zinc-700 bg-zinc-950/90"
                    : "border-zinc-800/70 bg-zinc-950/40 opacity-60"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cfg.enabled}
                      onChange={(e) =>
                        updateConfig(platform, { enabled: e.target.checked })
                      }
                      className="h-4 w-4 rounded border-zinc-700 bg-zinc-900 accent-indigo-500"
                    />
                    <PlatformBadgeIcon platform={platform} className="w-4 h-4 text-indigo-400" />
                    <span className="text-sm font-semibold text-zinc-100">
                      {meta.name}
                    </span>
                  </label>

                  <span
                    className={`text-[11px] font-mono truncate max-w-[120px] ${
                      account?.connected ? "text-emerald-400" : "text-amber-400"
                    }`}
                  >
                    {handleLabel}
                  </span>
                </div>

                {/* Select Box: image / video / no-image */}
                <div className="space-y-1.5">
                  <label
                    htmlFor={`media-type-${platform}`}
                    className="block text-xs font-medium text-zinc-300"
                  >
                    Media Type ({meta.name})
                  </label>
                  <select
                    id={`media-type-${platform}`}
                    value={cfg.mediaType}
                    disabled={!cfg.enabled}
                    onChange={(e) =>
                      updateConfig(platform, {
                        mediaType: e.target.value as MediaType,
                        ...(e.target.value === "no-image"
                          ? { mediaUrl: "", mediaName: "", mediaMime: "", imageSummary: undefined }
                          : {}),
                      })
                    }
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="image">image</option>
                    <option value="video">video</option>
                    <option value="no-image">no-image</option>
                  </select>
                </div>

                {cfg.mediaType !== "no-image" ? (
                  <div className="space-y-2.5">
                    <label className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-zinc-700 bg-zinc-900/50 px-3 py-4 text-center cursor-pointer hover:border-indigo-500/60 transition">
                      <UploadIcon className="w-4 h-4 text-indigo-400" />
                      <span className="text-xs font-medium text-zinc-200">
                        {cfg.mediaName
                          ? cfg.mediaName
                          : `Upload ${cfg.mediaType} for ${meta.name}`}
                      </span>
                      <span className="text-[10px] text-zinc-500">
                        {cfg.mediaType === "image" ? "PNG, JPG, WebP, SVG" : "MP4, MOV, WebM"}
                      </span>
                      <input
                        type="file"
                        disabled={!cfg.enabled}
                        accept={cfg.mediaType === "image" ? "image/*" : "video/*"}
                        className="hidden"
                        onChange={(e) =>
                          handleFileUpload(platform, e.target.files?.[0])
                        }
                      />
                    </label>

                    <input
                      type="url"
                      disabled={!cfg.enabled}
                      value={cfg.mediaUrl.startsWith("data:") ? "" : cfg.mediaUrl}
                      onChange={(e) =>
                        updateConfig(platform, {
                          mediaUrl: e.target.value,
                          mediaName: e.target.value ? "External media URL" : "",
                          imageSummary: e.target.value
                            ? `external ${cfg.mediaType} URL`
                            : undefined,
                        })
                      }
                      placeholder={`Or paste public ${cfg.mediaType} URL...`}
                      className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none"
                    />

                    {cfg.mediaUrl && (
                      <div className="space-y-1.5">
                        <div className="overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900 max-h-36 flex items-center justify-center">
                          {cfg.mediaType === "image" ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={cfg.mediaUrl}
                              alt={`${meta.name} upload preview`}
                              className="max-h-36 w-auto object-contain"
                            />
                          ) : (
                            <video
                              src={cfg.mediaUrl}
                              controls
                              className="max-h-36 w-full"
                            />
                          )}
                        </div>
                        <div className="flex items-center justify-between text-[10px]">
                          <button
                            type="button"
                            onClick={() => applyMediaToAll(platform)}
                            className="text-indigo-400 hover:underline"
                          >
                            Sync media to enabled platforms
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateConfig(platform, {
                                mediaUrl: "",
                                mediaName: "",
                                mediaMime: "",
                                imageSummary: undefined,
                              })
                            }
                            className="text-zinc-500 hover:text-rose-400"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 px-3 py-5 text-center text-xs text-zinc-500">
                    Text-only post selected ({meta.name}).
                    {platform === "instagram" && (
                      <span className="block mt-1 text-[10px] text-amber-400/90">
                        Note: Live Instagram API normally requires an image or video.
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Post Composer with Integrated AI Text Box Generator */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-zinc-100">
              2. Write Post (with In-Box AI Generator)
            </h2>
            <p className="text-xs text-zinc-400">
              Write directly or generate text right inside the editor from your initial draft, a short caption, or the image you just uploaded.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-zinc-400">
              {postText.length} chars
            </span>
            {platformConfigs.twitter.enabled && (
              <span
                className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] ${
                  postText.length > PLATFORM_CONFIG.twitter.maxChars
                    ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                    : "bg-zinc-800 text-zinc-300"
                }`}
              >
                X: {postText.length}/280
              </span>
            )}
          </div>
        </div>

        {/* Unified Editor Frame with Built-in AI Bar */}
        <div className="rounded-2xl border border-zinc-700 bg-zinc-950 overflow-hidden focus-within:border-indigo-500 transition">
          <textarea
            rows={5}
            value={postText}
            onChange={(e) => setPostText(e.target.value)}
            placeholder="Write your social post here — or type rough notes / upload an image above and click one of the AI generators below..."
            className="w-full resize-y bg-transparent px-4 py-3.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none"
          />

          {/* In-Textbox AI Controls */}
          <div className="border-t border-zinc-800 bg-zinc-900/80 px-3.5 py-3 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-indigo-300">
                <WandIcon className="w-3.5 h-3.5" />
                <span>AI Generate inside box:</span>
              </div>

              <input
                type="text"
                value={captionHint}
                onChange={(e) => setCaptionHint(e.target.value)}
                placeholder="Optional caption / topic hint..."
                className="flex-1 min-w-[180px] rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none"
              />

              <select
                value={aiTone}
                onChange={(e) => setAiTone(e.target.value)}
                aria-label="AI writing tone"
                className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
              >
                <option value="engaging">Engaging</option>
                <option value="professional">Professional</option>
                <option value="bold">Bold</option>
                <option value="minimal">Minimal</option>
                <option value="playful">Playful</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={assisting !== null}
                  onClick={() => handleInlineGenerate("initial-text")}
                  className="rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3 py-1.5 text-xs font-medium text-indigo-200 hover:bg-indigo-500/20 disabled:opacity-50"
                >
                  {assisting === "initial-text"
                    ? "Generating..."
                    : "From Initial Text"}
                </button>
                <button
                  type="button"
                  disabled={assisting !== null}
                  onClick={() => handleInlineGenerate("caption")}
                  className="rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3 py-1.5 text-xs font-medium text-indigo-200 hover:bg-indigo-500/20 disabled:opacity-50"
                >
                  {assisting === "caption" ? "Generating..." : "From Caption"}
                </button>
                <button
                  type="button"
                  disabled={assisting !== null}
                  onClick={() => handleInlineGenerate("image")}
                  className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-50"
                >
                  {assisting === "image"
                    ? "Analyzing Image..."
                    : "From Uploaded Image"}
                </button>
              </div>

              {assistProvider && (
                <span className="text-[11px] text-zinc-400">
                  Generated by {assistProvider}
                </span>
              )}
            </div>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="text-xs text-zinc-400">
            Will fire{" "}
            <span className="font-semibold text-zinc-200">
              {enabledPlatforms.length}
            </span>{" "}
            parallel POST API requests:{" "}
            <span className="font-mono text-[11px] text-indigo-300">
              {enabledPlatforms.map((p) => `/api/social/${p}`).join(", ") || "none"}
            </span>
          </div>

          <button
            type="submit"
            disabled={publishing || enabledPlatforms.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 transition shadow-lg shadow-indigo-950/50"
          >
            <SendIcon className="w-4 h-4" />
            {publishing
              ? "Sending API Requests..."
              : `One-Click Post to All (${enabledPlatforms.length})`}
          </button>
        </div>
      </div>
    </form>
  );
}
