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
      className={`group cursor-pointer rounded-2xl border bg-white p-4 transition-all duration-200 ${
        isHighlighted ? "animate-flash-highlight" : ""
      } ${
        isSelected
          ? "border-emerald-500 ring-2 ring-emerald-500/15 shadow-md"
          : isResolved
            ? "border-stone-200/70 bg-stone-50/70 opacity-85 hover:opacity-100"
            : "border-stone-200/90 shadow-xs hover:border-stone-300 hover:shadow-md"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-2">
          {/* Badges Row */}
          <div className="flex flex-wrap items-center gap-1.5">
            {!isResolved && rank !== undefined && (
              <span className="inline-flex items-center rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-bold text-stone-700">
                #{rank}
              </span>
            )}
            <CategoryBadge category={issue.category} compact />
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${severity.badgeClass}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${severity.dotClass}`} />
              {severity.label}
            </span>
          </div>

          {/* Title & Description */}
          <div>
            <h3
              className={`text-[15px] font-semibold leading-snug transition-colors group-hover:text-emerald-800 ${
                isResolved
                  ? "text-stone-500 line-through decoration-stone-400"
                  : "text-stone-900"
              }`}
            >
              {issue.title}
            </h3>
            {issue.description && (
              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-stone-600">
                {issue.description}
              </p>
            )}
          </div>

          {/* Location & Meta */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-500">
            <span className="inline-flex items-center gap-1 font-medium text-stone-700">
              <MapPin className="h-3.5 w-3.5 text-emerald-600" />
              {issue.area}
              {issue.location_detail ? (
                <span className="font-normal text-stone-500">
                  · {issue.location_detail}
                </span>
              ) : null}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {timeAgo(issue.created_at)}
            </span>
            <span className="text-stone-400">by {issue.reporter_name}</span>
          </div>
        </div>

        {/* Optional Photo Thumbnail */}
        {issue.photo_url && (
          <div className="h-20 w-24 shrink-0 overflow-hidden rounded-xl border border-stone-200 bg-stone-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={issue.photo_url}
              alt={issue.title}
              className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
            />
          </div>
        )}
      </div>

      {/* Action Footer */}
      <div
        className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isBusy || isResolved}
            onClick={() => onToggleConfirm(issue)}
            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${
              isConfirmedByMe
                ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                : "border-amber-200 bg-amber-50 text-amber-900 hover:border-amber-300 hover:bg-amber-100"
            }`}
          >
            <Flame
              className={`h-3.5 w-3.5 ${
                isConfirmedByMe
                  ? "fill-emerald-600 text-emerald-600"
                  : "fill-amber-500 text-amber-600"
              }`}
            />
            <span>{isConfirmedByMe ? "Confirmed by you" : "Still happening"}</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                isConfirmedByMe
                  ? "bg-emerald-600 text-white"
                  : "bg-white text-stone-800 shadow-2xs"
              }`}
            >
              {issue.confirmations_count}
            </span>
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => onToggleStatus(issue)}
            className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-600 transition hover:bg-stone-50 hover:text-stone-900 disabled:opacity-50"
            title={isResolved ? "Reopen this issue" : "Mark issue as resolved"}
          >
            {isResolved ? (
              <>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reopen</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                <span>Mark resolved</span>
              </>
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={() => onOpenDetail(issue)}
          className="inline-flex items-center gap-1 text-xs font-medium text-stone-500 transition hover:text-emerald-700"
        >
          <MessageSquare className="h-3.5 w-3.5" />
          <span>Updates</span>
        </button>
      </div>
    </article>
  );
}
