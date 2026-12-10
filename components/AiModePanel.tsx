"use client";

import React, { useState } from "react";
import { publishBatchToPlatforms } from "@/lib/client-publish";
import {
  ApiCredentials,
  ConnectedAccount,
  GeneratedCampaign,
  PLATFORM_CONFIG,
  PlatformId,
  SocialPublishRequest,
  SocialPublishResult,
} from "@/lib/types";
import {
  CheckIcon,
  EyeIcon,
  PlatformBadgeIcon,
  PlatformMonogramBadge,
  SendIcon,
  TrashIcon,
} from "./PlatformIcons";

const PLATFORMS: PlatformId[] = ["instagram", "facebook", "twitter"];

const TONES = [
  { id: "inspiring", label: "Friendly" },
  { id: "bold", label: "Bold & High-Energy" },
  { id: "minimal", label: "Minimal & Editorial" },
  { id: "playful", label: "Playful" },
  { id: "professional", label: "Professional" },
];

const STARTER_PROMPTS = [
  "Announce our new coffee blend, available this Friday. Warm and short.",
  "Launching our AI-powered workflow app that saves creators 10 hours every week",
  "Behind the scenes of our new minimalist workspace setup for remote teams",
];

interface AiModePanelProps {
  credentials: ApiCredentials;
  connectedAccounts?: Record<PlatformId, ConnectedAccount | null>;
  onRequireLogin: () => void;
  onPublishComplete: (results: SocialPublishResult[]) => void;
}

export function AiModePanel({
  credentials,
  connectedAccounts,
  onRequireLogin,
  onPublishComplete,
}: AiModePanelProps) {
  const [prompt, setPrompt] = useState("");
  const [tone, setTone] = useState("inspiring");
  const [selectedPlatforms, setSelectedPlatforms] = useState<PlatformId[]>([
    "instagram",
    "facebook",
    "twitter",
  ]);
  const [generating, setGenerating] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [campaign, setCampaign] = useState<GeneratedCampaign | null>(null);
  const [showFinalPreview, setShowFinalPreview] = useState(false);

  const togglePlatform = (platform: PlatformId) => {
    setSelectedPlatforms((prev) =>
      prev.includes(platform)
        ? prev.filter((p) => p !== platform)
        : [...prev, platform]
    );
  };

  const handleGenerate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError(null);
    if (!prompt.trim()) {
      setError("Tell the AI what you want to post first.");
      return;
    }
    if (selectedPlatforms.length === 0) {
      setError("Select at least one social platform.");
      return;
    }

    setGenerating(true);
    try {
      const res = await fetch("/api/ai/generate-campaign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          tone,
          platforms: selectedPlatforms,
          credentials,
        }),
      });
      const data = (await res.json()) as GeneratedCampaign & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Failed to generate campaign.");
      }
      setCampaign(data);
      setShowFinalPreview(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Generation failed.");
    } finally {
      setGenerating(false);
    }
  };

  const handleDiscardAll = () => {
    setCampaign(null);
    setShowFinalPreview(false);
    setError(null);
  };

  const toggleAssetDiscard = (platform: PlatformId) => {
    if (!campaign) return;
    setCampaign({
      ...campaign,
      assets: {
        ...campaign.assets,
        [platform]: {
          ...campaign.assets[platform],
          discarded: !campaign.assets[platform].discarded,
        },
      },
    });
  };

  const updateMasterParagraph = (value: string) => {
    if (!campaign) return;
    setCampaign({
      ...campaign,
      masterParagraph: value,
    });
  };

  const updatePlatformCaption = (platform: PlatformId, value: string) => {
    if (!campaign) return;
    setCampaign({
      ...campaign,
      assets: {
        ...campaign.assets,
        [platform]: {
          ...campaign.assets[platform],
          caption: value,
        },
      },
    });
  };

  const activeAssets = campaign
    ? PLATFORMS.map((p) => campaign.assets[p]).filter((a) => !a.discarded)
    : [];

  const handleConfirmPublish = async () => {
    if (!campaign || activeAssets.length === 0) return;
    const missingAuth = activeAssets
      .map((a) => a.platform)
      .filter((p) => !connectedAccounts?.[p]?.connected);
    if (missingAuth.length > 0) {
      setError(
        `Please log in to ${missingAuth
          .map((p) => (p === "twitter" ? "X" : PLATFORM_CONFIG[p].name))
          .join(", ")} in Connected accounts before posting.`
      );
      setShowFinalPreview(false);
      onRequireLogin();
      return;
    }

    setPublishing(true);
    setError(null);
    try {
      const requests: SocialPublishRequest[] = activeAssets.map((asset) => ({
        platform: asset.platform,
        text: asset.caption || campaign.masterParagraph,
        mediaType: "image",
        mediaUrl: asset.imageDataUrl,
        mediaName: `${asset.platform}-${asset.width}x${asset.height}.svg`,
        mode: "ai",
        aiModel: asset.modelUsed,
        dimensions: `${asset.width}x${asset.height}`,
        credentials,
      }));
      const results = await publishBatchToPlatforms(requests);
      onPublishComplete(results);
      setShowFinalPreview(false);
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Hero Heading matching screenshot */}
      <div className="space-y-1.5">
        <h1 className="text-3xl sm:text-[32px] font-bold tracking-tight text-[#141413]">
          What do you want to post?
        </h1>
        <p className="text-sm text-[#64625D]">
          Describe it once. Onepost writes the caption and generates an image sized for each account.
        </p>
      </div>

      {/* Main Composer Card */}
      <form
        onSubmit={handleGenerate}
        className="rounded-2xl border border-[#E6E2D8] bg-white p-6 sm:p-7 space-y-6 shadow-[0_1px_3px_rgba(20,20,19,0.04)]"
      >
        <div className="space-y-2">
          <label
            htmlFor="ai-prompt"
            className="block text-xs font-semibold text-[#141413]"
          >
            What should the post say?
          </label>
          <textarea
            id="ai-prompt"
            rows={4}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="e.g. Announce our new coffee blend, available this Friday. Warm and short."
            className="w-full rounded-xl border border-[#DCD7CC] bg-white px-4 py-3 text-sm text-[#141413] placeholder:text-[#9E9A90] focus:border-[#6D08DF] focus:outline-none"
          />
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[11px] text-[#8E8A80]">Try:</span>
            {STARTER_PROMPTS.map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => setPrompt(sample)}
                className="rounded-full border border-[#E6E2D8] bg-[#FAF9F6] px-2.5 py-1 text-[11px] text-[#64625D] hover:border-[#6D08DF]/40 hover:text-[#141413] transition"
              >
                {sample.slice(0, 44)}…
              </button>
            ))}
          </div>
        </div>

        {/* Post to */}
        <div className="space-y-2.5">
          <span className="block text-xs font-semibold text-[#141413]">
            Post to
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {PLATFORMS.map((p) => {
              const meta = PLATFORM_CONFIG[p];
              const active = selectedPlatforms.includes(p);
              const acct = connectedAccounts?.[p];
              const aspectShort = meta.aspectLabel.split(" ")[0];
              const displayName = p === "twitter" ? "X" : meta.name;

              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => togglePlatform(p)}
                  className={`flex items-center justify-between gap-2.5 rounded-xl border-[1.5px] px-3.5 py-3 text-left transition ${
                    active
                      ? "border-[#6D08DF] bg-[#FAF7FF]"
                      : "border-[#E6E2D8] bg-[#FAF9F6] hover:border-[#CFC9BC]"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <PlatformMonogramBadge platform={p} className="w-8 h-8" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#141413] truncate">
                        {displayName}
                      </div>
                      <div className="text-[11px] text-[#64625D] truncate">
                        {aspectShort} · {meta.width} × {meta.height}
                      </div>
                      {acct?.connected && (
                        <div className="text-[10px] font-medium text-emerald-700 truncate">
                          {acct.username ? `@${acct.username}` : acct.displayName}
                        </div>
                      )}
                    </div>
                  </div>

                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full transition ${
                      active
                        ? "bg-[#6D08DF] text-white"
                        : "border border-[#CFC9BC] bg-white text-transparent"
                    }`}
                  >
                    <CheckIcon className="w-3 h-3" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Tone + Models Row */}
        <div className="grid gap-4 sm:grid-cols-[1fr_220px] items-end">
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-[#141413]">
              Platform image styles
            </span>
            <div className="flex flex-wrap gap-2">
              {PLATFORMS.map((p) => {
                const active = selectedPlatforms.includes(p);
                const meta = PLATFORM_CONFIG[p];
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => togglePlatform(p)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? "border-[#6D08DF] bg-[#FAF7FF] text-[#141413]"
                        : "border-[#E6E2D8] bg-[#FAF9F6] text-[#64625D] hover:border-[#CFC9BC]"
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded-full ${
                        active
                          ? "bg-[#6D08DF] text-white"
                          : "border border-[#CFC9BC] bg-white text-transparent"
                      }`}
                    >
                      <CheckIcon className="w-2.5 h-2.5" />
                    </span>
                    <span>{meta.aiModel.split("·")[0].trim()}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-[#6E6B64]">
              Each selected account gets an image sized to its native dimensions.
            </p>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="ai-tone"
              className="block text-xs font-semibold text-[#141413]"
            >
              Tone
            </label>
            <select
              id="ai-tone"
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              className="w-full rounded-xl border border-[#DCD7CC] bg-white px-3.5 py-2.5 text-xs font-medium text-[#141413] focus:border-[#6D08DF] focus:outline-none"
            >
              {TONES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
            {error}
          </div>
        )}

        {/* Card Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#ECE9E0] pt-4">
          <p className="text-xs text-[#6E6B64]">
            You review every post before anything is published.
          </p>

          <button
            type="submit"
            disabled={generating}
            className="inline-flex items-center gap-2 rounded-xl bg-[#6D08DF] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#5B05BD] disabled:opacity-50 transition shadow-sm"
          >
            <span>
              {generating
                ? "Generating…"
                : `Generate for ${selectedPlatforms.length} ${
                    selectedPlatforms.length === 1 ? "account" : "accounts"
                  } →`}
            </span>
          </button>
        </div>
      </form>

      {/* Generated Campaign & Pre-Post Review */}
      {campaign && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-[#E6E2D8] bg-white p-6 space-y-5 shadow-[0_1px_3px_rgba(20,20,19,0.04)]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#141413]">
                  Review &amp; customize generated posts
                </h3>
                <p className="text-xs text-[#64625D]">
                  Provider:{" "}
                  <span className="text-[#6D08DF] font-semibold">
                    {campaign.provider}
                  </span>{" "}
                  · Edit captions or discard individual platforms before posting.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDiscardAll}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  <TrashIcon className="w-3.5 h-3.5" />
                  Discard
                </button>
                <button
                  type="button"
                  onClick={() => handleGenerate()}
                  disabled={generating}
                  className="rounded-xl border border-[#DCD7CC] bg-white px-3.5 py-2 text-xs font-semibold text-[#141413] hover:bg-[#FAF9F6]"
                >
                  Regenerate
                </button>
                <button
                  type="button"
                  disabled={activeAssets.length === 0}
                  onClick={() => setShowFinalPreview(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#6D08DF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5B05BD] disabled:opacity-50"
                >
                  <EyeIcon className="w-4 h-4" />
                  Preview &amp; Post ({activeAssets.length})
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="master-paragraph"
                className="block text-xs font-semibold text-[#141413]"
              >
                Master caption (editable)
              </label>
              <textarea
                id="master-paragraph"
                rows={3}
                value={campaign.masterParagraph}
                onChange={(e) => updateMasterParagraph(e.target.value)}
                className="w-full rounded-xl border border-[#DCD7CC] bg-[#FAF9F6] px-4 py-3 text-sm text-[#141413] focus:border-[#6D08DF] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              {PLATFORMS.map((platform) => {
                const asset = campaign.assets[platform];
                const meta = PLATFORM_CONFIG[platform];
                const account = connectedAccounts?.[platform];
                const handleLabel = account?.connected
                  ? account.username
                    ? `@${account.username}`
                    : account.displayName
                  : "Not logged in";
                const charCount = asset.caption.length;
                const overLimit = charCount > meta.maxChars;

                return (
                  <div
                    key={platform}
                    className={`rounded-2xl border p-4 flex flex-col gap-3 transition ${
                      asset.discarded
                        ? "border-[#E6E2D8] bg-[#FAF9F6] opacity-55"
                        : "border-[#E6E2D8] bg-[#FAF9F6]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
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
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleAssetDiscard(platform)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border bg-white ${
                          asset.discarded
                            ? "border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                            : "border-[#DCD7CC] text-[#52504B] hover:border-rose-300 hover:text-rose-700"
                        }`}
                      >
                        {asset.discarded ? "Restore" : "Discard"}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                      <span className="rounded-md bg-[#FAF7FF] border border-[#D8B4FE] px-2 py-0.5 text-[#5B05BD] font-medium">
                        {asset.modelUsed}
                      </span>
                      <span className="rounded-md bg-[#EAE7DF] px-2 py-0.5 font-mono text-[#52504B]">
                        {asset.width}×{asset.height}
                      </span>
                    </div>

                    <div className="overflow-hidden rounded-xl border border-[#E6E2D8] bg-white flex items-center justify-center max-h-60">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={asset.imageDataUrl}
                        alt={`${meta.name} AI generated artwork`}
                        className="w-full h-full object-contain max-h-60"
                      />
                    </div>

                    <div className="space-y-1 flex-1 flex flex-col">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-medium text-[#64625D]">
                          Platform Caption
                        </span>
                        <span
                          className={
                            overLimit
                              ? "text-rose-700 font-semibold"
                              : "text-[#8E8A80]"
                          }
                        >
                          {charCount}/{meta.maxChars}
                        </span>
                      </div>
                      <textarea
                        rows={4}
                        value={asset.caption}
                        disabled={asset.discarded}
                        onChange={(e) =>
                          updatePlatformCaption(platform, e.target.value)
                        }
                        className="w-full flex-1 rounded-xl border border-[#DCD7CC] bg-white p-2.5 text-xs text-[#141413] focus:border-[#6D08DF] focus:outline-none"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Pre-Publish Preview Modal */}
      {showFinalPreview && campaign && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4">
          <div className="w-full max-w-5xl rounded-2xl border border-[#E6E2D8] bg-white text-[#141413] shadow-2xl overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E2D8] px-6 py-4">
              <div>
                <h3 className="text-lg font-bold">Final Post Preview</h3>
                <p className="text-xs text-[#64625D]">
                  Review how your post will appear on each selected account before publishing live.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowFinalPreview(false)}
                className="rounded-lg border border-[#DCD7CC] px-3 py-1.5 text-xs font-medium text-[#52504B] hover:bg-[#F5F3EE]"
              >
                Back to Edit
              </button>
            </div>

            <div className="max-h-[68vh] overflow-y-auto p-6 grid gap-4 md:grid-cols-3 bg-[#FAF9F6]">
              {activeAssets.map((asset) => {
                const meta = PLATFORM_CONFIG[asset.platform];
                return (
                  <div
                    key={asset.platform}
                    className="rounded-xl border border-[#E6E2D8] bg-white overflow-hidden flex flex-col"
                  >
                    <div className="flex items-center justify-between border-b border-[#E6E2D8] px-3.5 py-2.5">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#141413]">
                        <PlatformBadgeIcon platform={asset.platform} className="w-4 h-4 text-[#6D08DF]" />
                        <span>{asset.platform === "twitter" ? "X" : meta.name}</span>
                      </div>
                      <span className="text-[10px] font-mono text-[#64625D]">
                        {asset.width}×{asset.height}
                      </span>
                    </div>
                    <div className="bg-[#F5F3EE] flex items-center justify-center p-2 max-h-52">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={asset.imageDataUrl}
                        alt={`${meta.name} preview`}
                        className="max-h-48 w-auto rounded-lg object-contain"
                      />
                    </div>
                    <div className="p-3.5 text-xs text-[#141413] whitespace-pre-wrap leading-relaxed">
                      {asset.caption}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E6E2D8] bg-white px-6 py-4">
              <button
                type="button"
                onClick={handleDiscardAll}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                <TrashIcon className="w-4 h-4" />
                Discard Post
              </button>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowFinalPreview(false)}
                  className="rounded-xl border border-[#DCD7CC] px-4 py-2 text-xs font-medium text-[#52504B] hover:bg-[#F5F3EE]"
                >
                  Keep Editing
                </button>
                <button
                  type="button"
                  disabled={publishing || activeAssets.length === 0}
                  onClick={handleConfirmPublish}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#6D08DF] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#5B05BD] disabled:opacity-50"
                >
                  <SendIcon className="w-4 h-4" />
                  {publishing
                    ? "Publishing Live…"
                    : `Publish to ${activeAssets.length} ${
                        activeAssets.length === 1 ? "Account" : "Accounts"
                      }`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
