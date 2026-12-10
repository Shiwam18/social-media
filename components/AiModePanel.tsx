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
  EyeIcon,
  PlatformBadgeIcon,
  SendIcon,
  SparklesIcon,
  TrashIcon,
} from "./PlatformIcons";

const PLATFORMS: PlatformId[] = ["instagram", "facebook", "twitter"];

const TONES = [
  { id: "inspiring", label: "Inspiring" },
  { id: "bold", label: "Bold & High-Energy" },
  { id: "minimal", label: "Minimal & Editorial" },
  { id: "playful", label: "Playful" },
  { id: "professional", label: "Professional" },
];

const STARTER_PROMPTS = [
  "Launching our AI-powered workflow app that saves creators 10 hours every week",
  "Weekend coffee drop: single-origin Ethiopian roast now available online and in-store",
  "Behind the scenes of our new minimalist workspace setup for remote product teams",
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
          .map((p) => PLATFORM_CONFIG[p].name)
          .join(", ")} in the Account Login Pane before posting.`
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
      {/* Prompt Composer */}
      <form
        onSubmit={handleGenerate}
        className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300 mb-2">
              <SparklesIcon className="w-3.5 h-3.5" />
              Multi-Model AI Campaign Generator
            </div>
            <h2 className="text-lg font-semibold text-zinc-100">
              Describe your post idea once
            </h2>
            <p className="text-xs text-zinc-400">
              Multiple AI models generate platform-specific image dimensions and tailored copy for Instagram, Facebook, and X.
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <label htmlFor="ai-prompt" className="block text-xs font-medium text-zinc-300">
            What do you want to post about?
          </label>
          <textarea
            id="ai-prompt"
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="e.g., Launching our summer creator toolkit with 40% early-bird access for designers and founders..."
            className="w-full rounded-xl border border-zinc-800 bg-zinc-950/90 px-4 py-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none"
          />
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[11px] text-zinc-500">Try:</span>
            {STARTER_PROMPTS.map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => setPrompt(sample)}
                className="rounded-full border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-[11px] text-zinc-400 hover:border-zinc-700 hover:text-zinc-200 transition"
              >
                {sample.slice(0, 44)}…
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <span className="block text-xs font-medium text-zinc-300">
              Target Accounts & AI Image Dimensions
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {PLATFORMS.map((p) => {
                const meta = PLATFORM_CONFIG[p];
                const active = selectedPlatforms.includes(p);
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => togglePlatform(p)}
                    className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition ${
                      active
                        ? "border-indigo-500/60 bg-indigo-500/10 text-zinc-100"
                        : "border-zinc-800 bg-zinc-950/60 text-zinc-500 hover:border-zinc-700"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      <PlatformBadgeIcon platform={p} className="w-3.5 h-3.5" />
                      <span>{meta.name}</span>
                    </div>
                    <span className="text-[11px] font-mono opacity-80">
                      {meta.width}×{meta.height}
                    </span>
                    <span className="text-[10px] opacity-70 truncate w-full">
                      {meta.aiModel.split("·")[0].trim()}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="ai-tone" className="block text-xs font-medium text-zinc-300">
              Creative Tone & Visual Palette
            </label>
            <select
              id="ai-tone"
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 focus:border-indigo-500 focus:outline-none"
            >
              {TONES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
            <div className="pt-1 flex justify-end">
              <button
                type="submit"
                disabled={generating}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 transition"
              >
                <SparklesIcon className="w-4 h-4" />
                {generating ? "Generating Images & Copy…" : "Generate AI Preview"}
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
            {error}
          </div>
        )}
      </form>

      {/* Generated Campaign & Pre-Post Review */}
      {campaign && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-zinc-100">
                  Generated Post Paragraph & Multi-Model Assets
                </h3>
                <p className="text-xs text-zinc-400">
                  Provider:{" "}
                  <span className="text-indigo-300 font-medium">{campaign.provider}</span> · Review and edit before posting, or discard if you don&apos;t like it.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDiscardAll}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                >
                  <TrashIcon className="w-3.5 h-3.5" />
                  Discard Campaign
                </button>
                <button
                  type="button"
                  onClick={() => handleGenerate()}
                  disabled={generating}
                  className="rounded-xl border border-zinc-700 px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                >
                  Regenerate
                </button>
                <button
                  type="button"
                  disabled={activeAssets.length === 0}
                  onClick={() => setShowFinalPreview(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  <EyeIcon className="w-4 h-4" />
                  Preview & One-Click Post ({activeAssets.length})
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="master-paragraph"
                className="block text-xs font-medium text-zinc-300"
              >
                Generated Post Paragraph (editable)
              </label>
              <textarea
                id="master-paragraph"
                rows={3}
                value={campaign.masterParagraph}
                onChange={(e) => updateMasterParagraph(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-3 text-sm text-zinc-100 focus:border-indigo-500 focus:outline-none"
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
                        ? "border-zinc-800/70 bg-zinc-950/40 opacity-50"
                        : "border-zinc-800 bg-zinc-950/90"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <PlatformBadgeIcon platform={platform} className="w-4 h-4 text-indigo-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-zinc-100">{meta.name}</div>
                          <div
                            className={`text-[11px] truncate ${
                              account?.connected ? "text-emerald-400" : "text-amber-400"
                            }`}
                          >
                            {handleLabel}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleAssetDiscard(platform)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-medium border ${
                          asset.discarded
                            ? "border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10"
                            : "border-zinc-700 text-zinc-300 hover:border-rose-500/50 hover:text-rose-300"
                        }`}
                      >
                        {asset.discarded ? "Restore" : "Discard"}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                      <span className="rounded-md bg-indigo-500/15 border border-indigo-500/30 px-2 py-0.5 text-indigo-300 font-medium">
                        {asset.modelUsed}
                      </span>
                      <span className="rounded-md bg-zinc-800 px-2 py-0.5 font-mono text-zinc-300">
                        {asset.width}×{asset.height} ({asset.aspectLabel})
                      </span>
                    </div>

                    <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900 flex items-center justify-center max-h-60">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={asset.imageDataUrl}
                        alt={`${meta.name} AI generated artwork`}
                        className="w-full h-full object-contain max-h-60"
                      />
                    </div>

                    <div className="space-y-1 flex-1 flex flex-col">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-zinc-400">Platform Caption</span>
                        <span className={overLimit ? "text-rose-400 font-semibold" : "text-zinc-500"}>
                          {charCount}/{meta.maxChars}
                        </span>
                      </div>
                      <textarea
                        rows={4}
                        value={asset.caption}
                        disabled={asset.discarded}
                        onChange={(e) => updatePlatformCaption(platform, e.target.value)}
                        className="w-full flex-1 rounded-xl border border-zinc-800 bg-zinc-900/80 p-2.5 text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Pre-Publish Preview & Discard Modal */}
      {showFinalPreview && campaign && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-5xl rounded-2xl border border-zinc-800 bg-zinc-950 text-zinc-100 shadow-2xl overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 px-6 py-4">
              <div>
                <h3 className="text-lg font-semibold">Final Post Preview</h3>
                <p className="text-xs text-zinc-400">
                  Review how your post will appear on each selected account. You can discard this draft or confirm to post with one click.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowFinalPreview(false)}
                className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800"
              >
                Back to Edit
              </button>
            </div>

            <div className="max-h-[68vh] overflow-y-auto p-6 grid gap-4 md:grid-cols-3">
              {activeAssets.map((asset) => {
                const meta = PLATFORM_CONFIG[asset.platform];
                return (
                  <div
                    key={asset.platform}
                    className="rounded-xl border border-zinc-800 bg-zinc-900/70 overflow-hidden flex flex-col"
                  >
                    <div className="flex items-center justify-between border-b border-zinc-800 px-3.5 py-2.5">
                      <div className="flex items-center gap-2 text-xs font-semibold">
                        <PlatformBadgeIcon platform={asset.platform} className="w-4 h-4 text-indigo-400" />
                        <span>{meta.name}</span>
                      </div>
                      <span className="text-[10px] font-mono text-zinc-400">
                        {asset.width}×{asset.height}
                      </span>
                    </div>
                    <div className="bg-zinc-950 flex items-center justify-center p-2 max-h-52">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={asset.imageDataUrl}
                        alt={`${meta.name} preview`}
                        className="max-h-48 w-auto rounded-lg object-contain"
                      />
                    </div>
                    <div className="p-3.5 text-xs text-zinc-200 whitespace-pre-wrap leading-relaxed">
                      {asset.caption}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800 bg-zinc-900/60 px-6 py-4">
              <button
                type="button"
                onClick={handleDiscardAll}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
              >
                <TrashIcon className="w-4 h-4" />
                Discard Post
              </button>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowFinalPreview(false)}
                  className="rounded-xl border border-zinc-700 px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
                >
                  Keep Editing
                </button>
                <button
                  type="button"
                  disabled={publishing || activeAssets.length === 0}
                  onClick={handleConfirmPublish}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  <SendIcon className="w-4 h-4" />
                  {publishing
                    ? "Publishing to Platforms…"
                    : `Hit Post (${activeAssets.length} Platforms)`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
