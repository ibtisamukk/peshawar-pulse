"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  Check,
  CheckCircle2,
  Clock,
  Flame,
  Link2,
  Loader2,
  MapPin,
  RotateCcw,
  Send,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getSeverityLevel, timeAgo } from "@/lib/peshawar-data";
import type { Issue, IssueUpdate } from "@/lib/types";
import { CategoryBadge } from "./CategoryBadge";

interface IssueDetailDrawerProps {
  issue: Issue | null;
  userId: string | null;
  userName: string;
  isConfirmedByMe: boolean;
  isBusy: boolean;
  onClose: () => void;
  onToggleConfirm: (issue: Issue) => void;
  onToggleStatus: (issue: Issue, note?: string) => void;
  onEnsureSession: () => Promise<{ id: string; name: string } | null>;
}

export function IssueDetailDrawer({
  issue,
  userId,
  userName,
  isConfirmedByMe,
  isBusy,
  onClose,
  onToggleConfirm,
  onToggleStatus,
  onEnsureSession,
}: IssueDetailDrawerProps) {
  const [updates, setUpdates] = useState<IssueUpdate[]>([]);
  const [loadingUpdates, setLoadingUpdates] = useState(false);
  const [note, setNote] = useState("");
  const [postingNote, setPostingNote] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (!issue) return;
    let active = true;
    const supabase = createClient();

    async function loadUpdates() {
      setLoadingUpdates(true);
      const { data } = await supabase
        .from("issue_updates")
        .select("*")
        .eq("issue_id", issue!.id)
        .order("created_at", { ascending: false })
        .limit(40);
      if (active) {
        setUpdates((data as IssueUpdate[]) ?? []);
        setLoadingUpdates(false);
      }
    }

    loadUpdates();

    const channel = supabase
      .channel(`issue-updates-${issue.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "issue_updates",
          filter: `issue_id=eq.${issue.id}`,
        },
        (payload) => {
          const incoming = payload.new as IssueUpdate;
          setUpdates((prev) =>
            prev.some((u) => u.id === incoming.id) ? prev : [incoming, ...prev]
          );
        }
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [issue]);

  if (!issue) return null;

  const severity = getSeverityLevel(issue.confirmations_count, issue.status);
  const isResolved = issue.status === "resolved";

  async function handlePostComment(e: FormEvent) {
    e.preventDefault();
    if (!note.trim()) return;
    setPostingNote(true);
    try {
      let uid = userId;
      let author = userName;
      if (!uid) {
        const sessionInfo = await onEnsureSession();
        if (!sessionInfo) return;
        uid = sessionInfo.id;
        author = sessionInfo.name;
      }

      const supabase = createClient();
      const { error } = await supabase.from("issue_updates").insert({
        issue_id: issue!.id,
        user_id: uid,
        author_name: author,
        update_type: "comment",
        note: note.trim(),
      });
      if (!error) {
        setNote("");
      }
    } finally {
      setPostingNote(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-stone-950/35 backdrop-blur-xs"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-md flex-col border-l border-stone-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-stone-200 px-5 py-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <CategoryBadge category={issue.category} />
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${severity.badgeClass}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${severity.dotClass}`} />
                {severity.label}
              </span>
            </div>
            <h2 className="text-base font-bold leading-snug text-stone-900">
              {issue.title}
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={async () => {
                if (typeof window === "undefined") return;
                const url = `${window.location.origin}/?issue=${issue.id}`;
                try {
                  await navigator.clipboard.writeText(url);
                  setCopiedLink(true);
                  setTimeout(() => setCopiedLink(false), 2000);
                } catch {
                  // Ignore clipboard errors
                }
              }}
              className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-100"
              title="Copy link to this issue"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  <span className="text-emerald-700">Copied</span>
                </>
              ) : (
                <>
                  <Link2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Share</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
              aria-label="Close details"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {issue.photo_url && (
            <div className="overflow-hidden rounded-xl border border-stone-200 bg-stone-50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={issue.photo_url}
                alt={issue.title}
                className="max-h-60 w-full object-cover"
              />
            </div>
          )}

          {/* Location & Reporter */}
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-stone-200 bg-stone-50/80 p-3.5 text-xs">
            <div>
              <span className="text-stone-500">Neighborhood</span>
              <p className="mt-1 flex items-center gap-1 font-semibold text-stone-900">
                <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                {issue.area}
              </p>
              {issue.location_detail && (
                <p className="mt-0.5 text-stone-600">{issue.location_detail}</p>
              )}
            </div>
            <div>
              <span className="text-stone-500">Reported</span>
              <p className="mt-1 flex items-center gap-1 font-semibold text-stone-900">
                <Clock className="h-3.5 w-3.5 text-stone-400" />
                {timeAgo(issue.created_at)}
              </p>
              <p className="mt-0.5 text-stone-600">by {issue.reporter_name}</p>
            </div>
          </div>

          {issue.description && (
            <div>
              <h3 className="text-xs font-semibold text-stone-500">Details</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-stone-700">
                {issue.description}
              </p>
            </div>
          )}

          {/* Verification Box */}
          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-stone-900">
                  Community Verification
                </p>
                <p className="mt-0.5 text-xs text-stone-600">
                  Tap below if you can confirm this is still happening.
                </p>
              </div>
              <div className="text-right">
                <span className="text-2xl font-bold tabular-nums text-stone-900">
                  {issue.confirmations_count}
                </span>
                <p className="text-[11px] text-stone-500">confirmed</p>
              </div>
            </div>

            <div className="mt-3.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isBusy || isResolved}
                onClick={() => onToggleConfirm(issue)}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                  isConfirmedByMe
                    ? "border-emerald-300 bg-emerald-100 text-emerald-900 hover:bg-emerald-200/70"
                    : "border-amber-500 bg-amber-500 text-white hover:bg-amber-600"
                }`}
              >
                <Flame className="h-3.5 w-3.5" />
                <span>{isConfirmedByMe ? "Confirmed" : "Still happening"}</span>
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => onToggleStatus(issue)}
                className="flex items-center justify-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-700 transition hover:bg-stone-100 disabled:opacity-50"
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
          </div>

          {/* Live Timeline */}
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="text-xs font-semibold text-stone-600">
                Updates from Neighbors
              </h3>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                Live
              </span>
            </div>

            <form onSubmit={handlePostComment} className="mb-4 flex gap-2">
              <input
                type="text"
                maxLength={400}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Share a quick update (e.g. road cleared)..."
                className="flex-1 rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-xs text-stone-900 placeholder:text-stone-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={postingNote || !note.trim()}
                className="inline-flex items-center justify-center rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
              >
                {postingNote ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
              </button>
            </form>

            {loadingUpdates ? (
              <div className="flex items-center gap-2 py-6 text-xs text-stone-500">
                <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
                Loading updates...
              </div>
            ) : updates.length === 0 ? (
              <p className="py-4 text-xs text-stone-500">
                No updates yet. Add the first update above!
              </p>
            ) : (
              <ol className="space-y-3 border-l-2 border-stone-200 pl-4">
                {updates.map((u) => (
                  <li key={u.id} className="relative text-xs">
                    <span
                      className={`absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white ${
                        u.update_type === "resolved"
                          ? "bg-emerald-600"
                          : u.update_type === "confirmed"
                            ? "bg-amber-500"
                            : u.update_type === "reopened"
                              ? "bg-rose-500"
                              : "bg-sky-500"
                      }`}
                    />
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-stone-900">
                        {u.author_name}
                      </span>
                      <span className="text-[11px] text-stone-400">
                        {timeAgo(u.created_at)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-stone-600">{u.note}</p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
