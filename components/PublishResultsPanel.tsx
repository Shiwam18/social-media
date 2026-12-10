"use client";

import React, { useState } from "react";
import { PLATFORM_CONFIG, SocialPublishResult } from "@/lib/types";
import { PlatformBadgeIcon } from "./PlatformIcons";

export function PublishResultsPanel({
  results,
  onClear,
}: {
  results: SocialPublishResult[];
  onClear: () => void;
}) {
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  if (results.length === 0) return null;

  return (
    <section className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-zinc-100">
            Live Publish Activity ({results.filter((r) => r.success).length}/{results.length} succeeded)
          </h3>
          <p className="text-xs text-zinc-400">
            Each selected social platform executed a live POST request to its official API.
          </p>
        </div>
        <button
          type="button"
          onClick={onClear}
          className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800"
        >
          Clear Log
        </button>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {results.map((res, idx) => {
          const meta = PLATFORM_CONFIG[res.platform];
          const isExpanded = expandedIndex === idx;
          return (
            <div
              key={`${res.platform}-${res.timestamp}-${idx}`}
              className={`rounded-xl border p-4 space-y-2.5 ${
                res.success
                  ? "border-emerald-500/30 bg-emerald-950/20"
                  : "border-rose-500/30 bg-rose-950/20"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                  <PlatformBadgeIcon platform={res.platform} className="w-4 h-4" />
                  <span>{meta.name}</span>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    res.success
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-rose-500/20 text-rose-300"
                  }`}
                >
                  HTTP {res.httpStatus} · {res.success ? "Published" : "Failed"}
                </span>
              </div>

              <div className="text-[11px] font-mono text-zinc-400 break-all">
                {res.endpoint}
              </div>

              <div className="flex items-center justify-between text-xs text-zinc-300">
                <span className="rounded bg-zinc-800/90 px-2 py-0.5 text-[11px] text-zinc-300">
                  Live Platform API
                </span>
                {res.postId && (
                  <span className="font-mono text-[11px] text-zinc-400">
                    ID: {res.postId}
                  </span>
                )}
              </div>

              {res.warning && (
                <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-200">
                  {res.warning}
                </p>
              )}

              {res.error && (
                <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-200">
                  {res.error}
                </p>
              )}

              <div className="flex items-center justify-between pt-1">
                {res.permalink ? (
                  <a
                    href={res.permalink}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-medium text-indigo-400 hover:underline truncate max-w-[160px]"
                  >
                    View Live Post ↗
                  </a>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={() => setExpandedIndex(isExpanded ? null : idx)}
                  className="text-[11px] font-medium text-zinc-400 hover:text-zinc-200"
                >
                  {isExpanded ? "Hide JSON" : "Inspect Payload"}
                </button>
              </div>

              {isExpanded && (
                <pre className="max-h-48 overflow-auto rounded-lg bg-zinc-950 p-2.5 text-[10px] text-zinc-300 border border-zinc-800">
                  {JSON.stringify(
                    {
                      requestPayload: res.requestPayload,
                      responseBody: res.responseBody,
                    },
                    null,
                    2
                  )}
                </pre>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
