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
  ShieldCheck,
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
  onRequireAuth: (reason: string) => void;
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
  onRequireAuth,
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

    // Realtime subscription for live timeline updates on this issue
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
    if (!userId) {
      onRequireAuth("Sign in to post a live field update on this issue.");
      return;
    }
    setPostingNote(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("issue_updates").insert({
        issue_id: issue!.id,
        user_id: userId,
        author_name: userName,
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
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/75 backdrop-blur-sm"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-lg flex-col border-l border-emerald-500/25 bg-[#091117] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-800/90 px-5 py-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <CategoryBadge category={issue.category} />
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${severity.badgeClass}`}
              >
                {isResolved ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <ShieldCheck className="h-3.5 w-3.5" />
                )}
                {severity.label}
              </span>
            </div>
            <h2 className="text-lg font-bold leading-snug text-white">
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
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900/90 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-emerald-500/50 hover:text-emerald-200"
              title="Copy direct link to this Peshawar issue"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="text-emerald-300">Copied</span>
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
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
              aria-label="Close details"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Photo Evidence */}
          {issue.photo_url && (
            <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={issue.photo_url}
                alt={issue.title}
                className="max-h-64 w-full object-cover"
              />
            </div>
          )}

          {/* Meta Info */}
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-800/90 bg-slate-950/60 p-3.5 text-xs">
            <div>
              <span className="text-slate-500">Neighborhood</span>
              <p className="mt-0.5 flex items-center gap-1 font-semibold text-emerald-300">
                <MapPin className="h-3.5 w-3.5" />
                {issue.area}
              </p>
              {issue.location_detail && (
                <p className="mt-0.5 text-slate-400">{issue.location_detail}</p>
              )}
            </div>
            <div>
              <span className="text-slate-500">Reported</span>
              <p className="mt-0.5 flex items-center gap-1 font-semibold text-slate-200">
                <Clock className="h-3.5 w-3.5 text-slate-400" />
                {timeAgo(issue.created_at)}
              </p>
              <p className="mt-0.5 text-slate-400">by {issue.reporter_name}</p>
            </div>
          </div>

          {issue.description && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Description
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-200">
                {issue.description}
              </p>
            </div>
          )}

          {/* Community Verification Action Box */}
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                  Community Verification
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  Confirming pushes this issue higher on Peshawar&apos;s live priority feed.
                </p>
              </div>
              <div className="text-right">
                <span className="font-mono text-2xl font-bold text-white">
                  {issue.confirmations_count}
                </span>
                <p className="text-[10px] uppercase tracking-wider text-slate-400">
                  verified
                </p>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isBusy || isResolved}
                onClick={() => onToggleConfirm(issue)}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition disabled:opacity-50 ${
                  isConfirmedByMe
                    ? "border-emerald-400 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30"
                    : "border-amber-400/60 bg-amber-500 text-slate-950 hover:bg-amber-400"
                }`}
              >
                <Flame className="h-4 w-4" />
                <span>{isConfirmedByMe ? "Confirmed Active" : "Still Happening"}</span>
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => onToggleStatus(issue)}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-emerald-500/60 hover:text-emerald-200 disabled:opacity-50"
              >
                {isResolved ? (
                  <>
                    <RotateCcw className="h-4 w-4" />
                    <span>Reopen Issue</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    <span>Mark Resolved</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Live Activity Timeline */}
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Live Field Timeline
              </h3>
              <span className="text-[11px] text-emerald-400">● Realtime</span>
            </div>

            <form onSubmit={handlePostComment} className="mb-4 flex gap-2">
              <input
                type="text"
                maxLength={400}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Post a live update (e.g. WSSP crew arrived)..."
                className="flex-1 rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={postingNote || !note.trim()}
                className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
              >
                {postingNote ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
              </button>
            </form>

            {loadingUpdates ? (
              <div className="flex items-center gap-2 py-6 text-xs text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
                Loading live activity...
              </div>
            ) : updates.length === 0 ? (
              <p className="py-4 text-xs text-slate-500">
                No updates yet. Be the first to post a field note!
              </p>
            ) : (
              <ol className="space-y-2.5 border-l border-slate-800 pl-4">
                {updates.map((u) => (
                  <li key={u.id} className="relative text-xs">
                    <span
                      className={`absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-[#091117] ${
                        u.update_type === "resolved"
                          ? "bg-emerald-400"
                          : u.update_type === "confirmed"
                            ? "bg-amber-400"
                            : u.update_type === "reopened"
                              ? "bg-rose-400"
                              : "bg-sky-400"
                      }`}
                    />
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-200">
                        {u.author_name}
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {timeAgo(u.created_at)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-slate-400">{u.note}</p>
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
