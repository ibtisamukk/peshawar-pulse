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
      onRequireAuth("Sign in to post a field update on this issue.");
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
      className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-md flex-col border-l border-zinc-800 bg-zinc-950 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-zinc-800 px-5 py-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <CategoryBadge category={issue.category} />
              <span
                className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium ${severity.badgeClass}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${severity.dotClass}`} />
                {severity.label}
              </span>
            </div>
            <h2 className="text-base font-semibold leading-snug text-zinc-50">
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
              className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-zinc-800"
              title="Copy link to this issue"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="text-emerald-400">Copied</span>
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
              className="rounded-md p-1.5 text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-100"
              aria-label="Close details"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {issue.photo_url && (
            <div className="overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={issue.photo_url}
                alt={issue.title}
                className="max-h-60 w-full object-cover"
              />
            </div>
          )}

          {/* Location & Reporter */}
          <div className="grid grid-cols-2 gap-3 rounded-lg border border-zinc-800 bg-zinc-900/50 p-3.5 text-xs">
            <div>
              <span className="text-zinc-500">Neighborhood</span>
              <p className="mt-1 flex items-center gap-1 font-medium text-zinc-100">
                <MapPin className="h-3.5 w-3.5 text-zinc-400" />
                {issue.area}
              </p>
              {issue.location_detail && (
                <p className="mt-0.5 text-zinc-400">{issue.location_detail}</p>
              )}
            </div>
            <div>
              <span className="text-zinc-500">Reported</span>
              <p className="mt-1 flex items-center gap-1 font-medium text-zinc-100">
                <Clock className="h-3.5 w-3.5 text-zinc-400" />
                {timeAgo(issue.created_at)}
              </p>
              <p className="mt-0.5 text-zinc-400">by {issue.reporter_name}</p>
            </div>
          </div>

          {issue.description && (
            <div>
              <h3 className="text-xs font-medium text-zinc-400">Description</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-300">
                {issue.description}
              </p>
            </div>
          )}

          {/* Verification Card */}
          <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-zinc-200">
                  Community Verification
                </p>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Higher confirmations push this issue up the priority feed.
                </p>
              </div>
              <div className="text-right">
                <span className="font-mono text-2xl font-semibold tabular-nums text-zinc-50">
                  {issue.confirmations_count}
                </span>
                <p className="text-[11px] text-zinc-500">confirmed</p>
              </div>
            </div>

            <div className="mt-3.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isBusy || isResolved}
                onClick={() => onToggleConfirm(issue)}
                className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                  isConfirmedByMe
                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/20"
                    : "border-emerald-500 bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
                }`}
              >
                <Flame className="h-3.5 w-3.5" />
                <span>{isConfirmedByMe ? "Confirmed" : "Still happening"}</span>
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => onToggleStatus(issue)}
                className="flex items-center justify-center gap-2 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800 disabled:opacity-50"
              >
                {isResolved ? (
                  <>
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reopen</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                    <span>Mark resolved</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Live Timeline */}
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="text-xs font-medium text-zinc-400">
                Activity Timeline
              </h3>
              <span className="inline-flex items-center gap-1.5 text-[11px] text-zinc-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Live
              </span>
            </div>

            <form onSubmit={handlePostComment} className="mb-4 flex gap-2">
              <input
                type="text"
                maxLength={400}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Add a field update (e.g. crew on site)..."
                className="flex-1 rounded-lg border border-zinc-800 bg-zinc-900/60 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={postingNote || !note.trim()}
                className="inline-flex items-center justify-center rounded-lg bg-zinc-100 px-3 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200 disabled:opacity-50"
              >
                {postingNote ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
              </button>
            </form>

            {loadingUpdates ? (
              <div className="flex items-center gap-2 py-6 text-xs text-zinc-400">
                <Loader2 className="h-4 w-4 animate-spin text-zinc-400" />
                Loading activity...
              </div>
            ) : updates.length === 0 ? (
              <p className="py-4 text-xs text-zinc-500">
                No updates yet. Post the first update above.
              </p>
            ) : (
              <ol className="space-y-3 border-l border-zinc-800 pl-4">
                {updates.map((u) => (
                  <li key={u.id} className="relative text-xs">
                    <span
                      className={`absolute -left-[20.5px] top-1.5 h-2 w-2 rounded-full ${
                        u.update_type === "resolved"
                          ? "bg-emerald-500"
                          : u.update_type === "confirmed"
                            ? "bg-amber-400"
                            : u.update_type === "reopened"
                              ? "bg-rose-400"
                              : "bg-zinc-400"
                      }`}
                    />
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-zinc-200">
                        {u.author_name}
                      </span>
                      <span className="font-mono text-[10px] text-zinc-500">
                        {timeAgo(u.created_at)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-zinc-400">{u.note}</p>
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
