"use client";

import React, { useState } from "react";
import { PLATFORM_CONFIG, SocialPublishResult } from "@/lib/types";
import { PlatformMonogramBadge } from "./PlatformIcons";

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
    <section className="rounded-2xl border border-[#E6E2D8] bg-white p-5 space-y-4 shadow-[0_1px_3px_rgba(20,20,19,0.04)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-[#141413]">
            Live Publish Activity ({results.filter((r) => r.success).length}/{results.length} succeeded)
          </h3>
          <p className="text-xs text-[#64625D]">
            Each selected social platform executed a live POST request to its official API.
          </p>
        </div>
        <button
          type="button"
          onClick={onClear}
          className="rounded-lg border border-[#DCD7CC] bg-white px-3 py-1.5 text-xs font-medium text-[#52504B] hover:bg-[#F5F3EE]"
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
                  ? "border-emerald-200 bg-emerald-50/40"
                  : "border-rose-200 bg-rose-50/40"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#141413]">
                  <PlatformMonogramBadge platform={res.platform} className="w-6 h-6" />
                  <span>{res.platform === "twitter" ? "X" : meta.name}</span>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    res.success
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-rose-100 text-rose-800"
                  }`}
                >
                  HTTP {res.httpStatus} · {res.success ? "Published" : "Failed"}
                </span>
              </div>

              <div className="text-[11px] font-mono text-[#64625D] break-all">
                {res.endpoint}
              </div>

              <div className="flex items-center justify-between text-xs text-[#52504B]">
                <span className="rounded bg-[#EAE7DF] px-2 py-0.5 text-[11px] font-medium text-[#52504B]">
                  Live Platform API
                </span>
                {res.postId && (
                  <span className="font-mono text-[11px] text-[#64625D] truncate max-w-[120px]">
                    ID: {res.postId}
                  </span>
                )}
              </div>

              {res.warning && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800">
                  {res.warning}
                </p>
              )}

              {res.error && (
                <p className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-800">
                  {res.error}
                </p>
              )}

              <div className="flex items-center justify-between pt-1">
                {res.permalink ? (
                  <a
                    href={res.permalink}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-semibold text-[#6D08DF] hover:underline truncate max-w-[160px]"
                  >
                    View Live Post ↗
                  </a>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={() => setExpandedIndex(isExpanded ? null : idx)}
                  className="text-[11px] font-medium text-[#64625D] hover:text-[#141413]"
                >
                  {isExpanded ? "Hide JSON" : "Inspect Payload"}
                </button>
              </div>

              {isExpanded && (
                <pre className="max-h-48 overflow-auto rounded-lg bg-[#FAF9F6] p-2.5 text-[10px] text-[#141413] border border-[#E6E2D8]">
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
