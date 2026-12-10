"use client";

import {
  CheckCircle2,
  Clock,
  Flame,
  Image as ImageIcon,
  MapPin,
  MessageSquare,
  RotateCcw,
  ShieldCheck,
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
  const isTopHotspot = !isResolved && rank !== undefined && rank <= 3 && issue.confirmations_count >= 2;

  return (
    <article
      onClick={() => onOpenDetail(issue)}
      className={`group relative cursor-pointer overflow-hidden rounded-2xl border p-4 transition-all duration-300 ${
        isHighlighted ? "animate-flash-highlight" : ""
      } ${
        isSelected
          ? "border-emerald-400/70 bg-slate-900/95 shadow-[0_0_28px_rgba(16,185,129,0.16)]"
          : isTopHotspot
            ? "border-amber-500/35 bg-slate-900/85 hover:border-amber-400/60"
            : isResolved
              ? "border-slate-800/80 bg-slate-950/60 opacity-85 hover:opacity-100"
              : "border-slate-800/90 bg-slate-900/75 hover:border-slate-700 hover:bg-slate-900/95"
      }`}
    >
      {/* Top Priority Accent Bar for High-Confirmation Active Issues */}
      {!isResolved && issue.confirmations_count >= 3 && (
        <div
          className="absolute inset-x-0 top-0 h-0.5"
          style={{
            background:
              issue.confirmations_count >= 6
                ? "linear-gradient(90deg, #f43f5e, #fb923c, transparent)"
                : "linear-gradient(90deg, #f59e0b, #10b981, transparent)",
          }}
        />
      )}

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-2">
          {/* Badges Row */}
          <div className="flex flex-wrap items-center gap-1.5">
            {!isResolved && rank !== undefined && (
              <span
                className={`inline-flex items-center rounded-md px-1.5 py-0.5 font-mono text-[11px] font-bold ${
                  rank === 1
                    ? "bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/40"
                    : rank <= 3
                      ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40"
                      : "bg-slate-800 text-slate-400"
                }`}
              >
                #{rank}
              </span>
            )}
            <CategoryBadge category={issue.category} compact />
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${severity.badgeClass}`}
            >
              {isResolved ? (
                <CheckCircle2 className="h-3 w-3" />
              ) : (
                <ShieldCheck className="h-3 w-3" />
              )}
              {severity.label}
            </span>
          </div>

          {/* Title & Description */}
          <div>
            <h3
              className={`text-base font-semibold leading-snug transition group-hover:text-emerald-200 ${
                isResolved ? "text-slate-300 line-through decoration-emerald-500/60" : "text-white"
              }`}
            >
              {issue.title}
            </h3>
            {issue.description && (
              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-400">
                {issue.description}
              </p>
            )}
          </div>

          {/* Location & Meta */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1 font-medium text-emerald-300/90">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              {issue.area}
              {issue.location_detail ? ` · ${issue.location_detail}` : ""}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {timeAgo(issue.created_at)}
            </span>
            <span className="text-slate-500">by {issue.reporter_name}</span>
          </div>
        </div>

        {/* Optional Supabase Storage Photo Thumbnail */}
        {issue.photo_url && (
          <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-700/80 bg-slate-950">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={issue.photo_url}
              alt={issue.title}
              className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
            />
            <span className="absolute bottom-1 right-1 rounded bg-slate-950/80 p-0.5 text-emerald-300">
              <ImageIcon className="h-3 w-3" />
            </span>
          </div>
        )}
      </div>

      {/* Action Bar: Community Verification ("Still happening") + Resolve + Details */}
      <div
        className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isBusy || isResolved}
            onClick={() => onToggleConfirm(issue)}
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 ${
              isConfirmedByMe
                ? "border-emerald-400/70 bg-emerald-500/20 text-emerald-200 shadow-[0_0_16px_rgba(16,185,129,0.25)] hover:bg-emerald-500/30"
                : "border-amber-500/45 bg-amber-500/15 text-amber-200 hover:border-amber-400 hover:bg-amber-500/25"
            }`}
          >
            <Flame
              className={`h-3.5 w-3.5 ${
                isConfirmedByMe ? "fill-emerald-400 text-emerald-400" : "text-amber-400"
              }`}
            />
            <span>{isConfirmedByMe ? "Confirmed active" : "Still happening"}</span>
            <span className="rounded-md bg-slate-950/70 px-1.5 py-0.5 font-mono text-[11px] font-bold text-white">
              {issue.confirmations_count}
            </span>
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => onToggleStatus(issue)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition disabled:opacity-50 ${
              isResolved
                ? "border-slate-700 bg-slate-900 text-slate-300 hover:border-amber-500/50 hover:text-amber-200"
                : "border-slate-700/80 bg-slate-900/70 text-slate-300 hover:border-emerald-500/50 hover:text-emerald-200"
            }`}
            title={isResolved ? "Reopen this issue" : "Mark issue as resolved"}
          >
            {isResolved ? (
              <>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reopen</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                <span>Mark resolved</span>
              </>
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={() => onOpenDetail(issue)}
          className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 transition hover:text-emerald-300"
        >
          <MessageSquare className="h-3.5 w-3.5" />
          <span>Timeline</span>
        </button>
      </div>
    </article>
  );
}
