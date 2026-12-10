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
  CheckIcon,
  PlatformMonogramBadge,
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
      setError(
        "Upload an image on at least one enabled platform first to generate text from it."
      );
      return;
    }
    if (source === "caption" && !captionHint.trim() && !postText.trim()) {
      setError(
        "Enter a short caption or topic hint inside the composer bar first."
      );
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
      setError(
        "Enable at least one platform (Instagram, Facebook, or X) before posting."
      );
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
          .map((p) => (p === "twitter" ? "X" : PLATFORM_CONFIG[p].name))
          .join(", ")} in Connected accounts before posting.`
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
      {/* Hero Heading */}
      <div className="space-y-1.5">
        <h1 className="text-3xl sm:text-[32px] font-bold tracking-tight text-[#141413]">
          Compose your post manually
        </h1>
        <p className="text-sm text-[#64625D]">
          Attach media per platform or post text-only, then publish directly to your connected accounts.
        </p>
      </div>

      {/* Per-Platform Media Type Select Boxes & Uploads */}
      <div className="rounded-2xl border border-[#E6E2D8] bg-white p-6 space-y-4 shadow-[0_1px_3px_rgba(20,20,19,0.04)]">
        <div>
          <h2 className="text-sm font-bold text-[#141413]">
            1. Accounts &amp; Media Type
          </h2>
          <p className="text-xs text-[#64625D]">
            Choose <span className="font-semibold text-[#141413]">image</span>,{" "}
            <span className="font-semibold text-[#141413]">video</span>, or{" "}
            <span className="font-semibold text-[#141413]">no-image</span> individually for Instagram, Facebook, and X.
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
                className={`rounded-xl border-[1.5px] p-4 space-y-3.5 transition ${
                  cfg.enabled
                    ? "border-[#6D08DF] bg-[#FAF7FF]/60"
                    : "border-[#E6E2D8] bg-[#FAF9F6] opacity-65"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updateConfig(platform, { enabled: !cfg.enabled })
                    }
                    className="flex items-center gap-2.5 text-left min-w-0"
                  >
                    <PlatformMonogramBadge platform={platform} className="w-7 h-7" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#141413]">
                        {platform === "twitter" ? "X" : meta.name}
                      </div>
                      <div
                        className={`text-[11px] truncate font-medium ${
                          account?.connected ? "text-emerald-700" : "text-amber-700"
                        }`}
                      >
                        {handleLabel}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    aria-label={`Toggle ${meta.name}`}
                    onClick={() =>
                      updateConfig(platform, { enabled: !cfg.enabled })
                    }
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full transition ${
                      cfg.enabled
                        ? "bg-[#6D08DF] text-white"
                        : "border border-[#CFC9BC] bg-white text-transparent"
                    }`}
                  >
                    <CheckIcon className="w-3 h-3" />
                  </button>
                </div>

                {/* Select Box: image / video / no-image */}
                <div className="space-y-1.5">
                  <label
                    htmlFor={`media-type-${platform}`}
                    className="block text-xs font-semibold text-[#141413]"
                  >
                    Media Type
                  </label>
                  <select
                    id={`media-type-${platform}`}
                    value={cfg.mediaType}
                    disabled={!cfg.enabled}
                    onChange={(e) =>
                      updateConfig(platform, {
                        mediaType: e.target.value as MediaType,
                        ...(e.target.value === "no-image"
                          ? {
                              mediaUrl: "",
                              mediaName: "",
                              mediaMime: "",
                              imageSummary: undefined,
                            }
                          : {}),
                      })
                    }
                    className="w-full rounded-xl border border-[#DCD7CC] bg-white px-3 py-2 text-xs font-medium text-[#141413] focus:border-[#6D08DF] focus:outline-none"
                  >
                    <option value="image">image</option>
                    <option value="video">video</option>
                    <option value="no-image">no-image</option>
                  </select>
                </div>

                {cfg.mediaType !== "no-image" ? (
                  <div className="space-y-2.5">
                    <label className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#CFC9BC] bg-white px-3 py-4 text-center cursor-pointer hover:border-[#6D08DF] transition">
                      <UploadIcon className="w-4 h-4 text-[#6D08DF]" />
                      <span className="text-xs font-medium text-[#141413]">
                        {cfg.mediaName
                          ? cfg.mediaName
                          : `Upload ${cfg.mediaType}`}
                      </span>
                      <span className="text-[10px] text-[#8E8A80]">
                        {cfg.mediaType === "image"
                          ? "PNG, JPG, WebP, SVG"
                          : "MP4, MOV, WebM"}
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
                      placeholder={`Or paste public HTTPS ${cfg.mediaType} URL...`}
                      className="w-full rounded-lg border border-[#DCD7CC] bg-white px-3 py-1.5 text-xs text-[#141413] placeholder:text-[#9E9A90] focus:border-[#6D08DF] focus:outline-none"
                    />

                    {cfg.mediaUrl && (
                      <div className="space-y-1.5">
                        <div className="overflow-hidden rounded-lg border border-[#E6E2D8] bg-white max-h-36 flex items-center justify-center">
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
                            className="text-[#6D08DF] font-medium hover:underline"
                          >
                            Sync media to enabled accounts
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
                            className="text-[#6E6B64] hover:text-rose-700"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl border border-[#E6E2D8] bg-white px-3 py-5 text-center text-xs text-[#6E6B64]">
                    Text-only post selected.
                    {platform === "instagram" && (
                      <span className="block mt-1 text-[10px] text-amber-700">
                        Note: Instagram Graph API requires an image or video.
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
      <div className="rounded-2xl border border-[#E6E2D8] bg-white p-6 space-y-4 shadow-[0_1px_3px_rgba(20,20,19,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#141413]">
              2. Write Post (with In-Box AI Generator)
            </h2>
            <p className="text-xs text-[#64625D]">
              Write directly or generate copy inside the editor from rough notes, a hint, or an uploaded image.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-[#64625D]">{postText.length} chars</span>
            {platformConfigs.twitter.enabled && (
              <span
                className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] ${
                  postText.length > PLATFORM_CONFIG.twitter.maxChars
                    ? "bg-amber-50 text-amber-800 border border-amber-200"
                    : "bg-[#EAE7DF] text-[#52504B]"
                }`}
              >
                X: {postText.length}/280
              </span>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-[#DCD7CC] bg-white overflow-hidden focus-within:border-[#6D08DF] transition">
          <textarea
            rows={5}
            value={postText}
            onChange={(e) => setPostText(e.target.value)}
            placeholder="Write your social post here — or type rough notes / upload an image above and click one of the AI generators below..."
            className="w-full resize-y bg-transparent px-4 py-3.5 text-sm text-[#141413] placeholder:text-[#9E9A90] focus:outline-none"
          />

          <div className="border-t border-[#E6E2D8] bg-[#FAF9F6] px-3.5 py-3 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#6D08DF]">
                <WandIcon className="w-3.5 h-3.5" />
                <span>AI Generate inside box:</span>
              </div>

              <input
                type="text"
                value={captionHint}
                onChange={(e) => setCaptionHint(e.target.value)}
                placeholder="Optional caption / topic hint..."
                className="flex-1 min-w-[180px] rounded-lg border border-[#DCD7CC] bg-white px-2.5 py-1.5 text-xs text-[#141413] placeholder:text-[#9E9A90] focus:border-[#6D08DF] focus:outline-none"
              />

              <select
                value={aiTone}
                onChange={(e) => setAiTone(e.target.value)}
                aria-label="AI writing tone"
                className="rounded-lg border border-[#DCD7CC] bg-white px-2.5 py-1.5 text-xs font-medium text-[#141413] focus:border-[#6D08DF] focus:outline-none"
              >
                <option value="engaging">Friendly</option>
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
                  className="rounded-lg border border-[#D8B4FE] bg-[#FAF7FF] px-3 py-1.5 text-xs font-medium text-[#5B05BD] hover:bg-[#F3E8FF] disabled:opacity-50"
                >
                  {assisting === "initial-text"
                    ? "Generating..."
                    : "From Initial Text"}
                </button>
                <button
                  type="button"
                  disabled={assisting !== null}
                  onClick={() => handleInlineGenerate("caption")}
                  className="rounded-lg border border-[#D8B4FE] bg-[#FAF7FF] px-3 py-1.5 text-xs font-medium text-[#5B05BD] hover:bg-[#F3E8FF] disabled:opacity-50"
                >
                  {assisting === "caption" ? "Generating..." : "From Caption"}
                </button>
                <button
                  type="button"
                  disabled={assisting !== null}
                  onClick={() => handleInlineGenerate("image")}
                  className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
                >
                  {assisting === "image"
                    ? "Analyzing Image..."
                    : "From Uploaded Image"}
                </button>
              </div>

              {assistProvider && (
                <span className="text-[11px] text-[#64625D]">
                  Generated by {assistProvider}
                </span>
              )}
            </div>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#ECE9E0] pt-4">
          <div className="text-xs text-[#6E6B64]">
            Sending live POST requests to{" "}
            <span className="font-semibold text-[#141413]">
              {enabledPlatforms.length}
            </span>{" "}
            {enabledPlatforms.length === 1 ? "account" : "accounts"}.
          </div>

          <button
            type="submit"
            disabled={publishing || enabledPlatforms.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-[#6D08DF] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#5B05BD] disabled:opacity-50 transition shadow-sm"
          >
            <SendIcon className="w-4 h-4" />
            {publishing
              ? "Publishing Live…"
              : `Publish to ${enabledPlatforms.length} ${
                  enabledPlatforms.length === 1 ? "account" : "accounts"
                } →`}
          </button>
        </div>
      </div>
    </form>
  );
}
