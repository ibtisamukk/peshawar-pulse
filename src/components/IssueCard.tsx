"use client";

import {
  CheckCircle2,
  Clock,
  Flame,
  MapPin,
  MessageSquare,
  RotateCcw,
} from "lucide-react";
import { CategoryBadge } from "./CategoryBadge";
import { getSeverityLevel, timeAgo } from "@/lib/peshawar-data";
import type { Issue } from "@/lib/types";

interface IssueCardProps {
  issue: Issue;
  rank?: number;
  isConfirmedByMe: boolean;
  isBusy: boolean;
  isHighlighted: boolean;
  isSelected: boolean;
  onToggleConfirm: (issue: Issue) => void;
  onToggleStatus: (issue: Issue) => void;
  onOpenDetail: (issue: Issue) => void;
}

export function IssueCard({
  issue,
  rank,
  isConfirmedByMe,
  isBusy,
  isHighlighted,
  isSelected,
  onToggleConfirm,
  onToggleStatus,
  onOpenDetail,
}: IssueCardProps) {
  const severity = getSeverityLevel(issue.confirmations_count, issue.status);
  const isResolved = issue.status === "resolved";

  return (
    <article
      onClick={() => onOpenDetail(issue)}
      className={`group cursor-pointer rounded-xl border p-4 transition-colors duration-200 ${
        isHighlighted ? "animate-flash-highlight" : ""
      } ${
        isSelected
          ? "border-emerald-500/60 bg-zinc-900"
          : isResolved
            ? "border-zinc-800/70 bg-zinc-950/60 opacity-80 hover:opacity-100"
            : "border-zinc-800 bg-zinc-900/60 hover:border-zinc-700 hover:bg-zinc-900/90"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-2">
          {/* Top Metadata Badges */}
          <div className="flex flex-wrap items-center gap-1.5">
            {!isResolved && rank !== undefined && (
              <span className="inline-flex items-center rounded-md bg-zinc-800 px-1.5 py-0.5 font-mono text-[11px] font-medium text-zinc-300">
                #{rank}
              </span>
            )}
            <CategoryBadge category={issue.category} compact />
            <span
              className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium ${severity.badgeClass}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${severity.dotClass}`} />
              {severity.label}
            </span>
          </div>

          {/* Issue Title & Description */}
          <div>
            <h3
              className={`text-[15px] font-semibold leading-snug tracking-tight transition-colors group-hover:text-white ${
                isResolved
                  ? "text-zinc-400 line-through decoration-zinc-600"
                  : "text-zinc-100"
              }`}
            >
              {issue.title}
            </h3>
            {issue.description && (
              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-400">
                {issue.description}
              </p>
            )}
          </div>

          {/* Location & Timestamp */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400">
            <span className="inline-flex items-center gap-1 font-medium text-zinc-300">
              <MapPin className="h-3.5 w-3.5 text-zinc-500" />
              {issue.area}
              {issue.location_detail ? (
                <span className="font-normal text-zinc-500">
                  · {issue.location_detail}
                </span>
              ) : null}
            </span>
            <span className="inline-flex items-center gap-1 text-zinc-500">
              <Clock className="h-3 w-3" />
              {timeAgo(issue.created_at)}
            </span>
          </div>
        </div>

        {/* Optional Uploaded Photo Proof */}
        {issue.photo_url && (
          <div className="h-18 w-22 shrink-0 overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={issue.photo_url}
              alt={issue.title}
              className="h-full w-full object-cover"
            />
          </div>
        )}
      </div>

      {/* Action Footer */}
      <div
        className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 pt-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isBusy || isResolved}
            onClick={() => onToggleConfirm(issue)}
            className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${
              isConfirmedByMe
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/20"
                : "border-zinc-700 bg-zinc-950 text-zinc-200 hover:border-zinc-600 hover:bg-zinc-800"
            }`}
          >
            <Flame
              className={`h-3.5 w-3.5 ${
                isConfirmedByMe
                  ? "fill-emerald-400 text-emerald-400"
                  : "text-amber-400"
              }`}
            />
            <span>{isConfirmedByMe ? "Confirmed" : "Still happening"}</span>
            <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-zinc-100">
              {issue.confirmations_count}
            </span>
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => onToggleStatus(issue)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-transparent px-2.5 py-1.5 text-xs font-medium text-zinc-400 transition hover:border-zinc-700 hover:bg-zinc-800/70 hover:text-zinc-100 disabled:opacity-50"
            title={isResolved ? "Reopen this issue" : "Mark issue as resolved"}
          >
            {isResolved ? (
              <>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reopen</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                <span>Resolve</span>
              </>
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={() => onOpenDetail(issue)}
          className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 transition hover:text-zinc-200"
        >
          <MessageSquare className="h-3.5 w-3.5" />
          <span>Timeline</span>
        </button>
      </div>
    </article>
  );
}
