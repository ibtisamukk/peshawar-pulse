"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, RefreshCw } from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { timeAgo } from "@/lib/peshawar-data";
import type { IssueUpdate } from "@/lib/types";

interface EdgePulseSummary {
  city: string;
  pulse_status: "HIGH ALERT" | "ELEVATED" | "STEADY";
  headline: string;
  active_count: number;
  resolved_count: number;
  total_confirmations: number;
  resolution_rate: number;
  top_area: string;
  top_area_confirmations: number;
  top_category: string;
  top_issue_id: string | null;
  generated_at: string;
  runtime: string;
}

interface CityPulseBriefProps {
  refreshSignal: number;
  onFocusIssue: (issueId: string) => void;
}

export function CityPulseBrief({
  refreshSignal,
  onFocusIssue,
}: CityPulseBriefProps) {
  const configured = isSupabaseConfigured();
  const [summary, setSummary] = useState<EdgePulseSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [recentUpdates, setRecentUpdates] = useState<IssueUpdate[]>([]);

  const fetchEdgeBrief = useCallback(async () => {
    if (!configured) return;
    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.functions.invoke<EdgePulseSummary>(
        "city-pulse-summary",
        { method: "GET" }
      );
      if (!error && data && !("error" in data)) {
        setSummary(data);
      }
    } catch {
      // Ignore transient edge invoke errors
    } finally {
      setLoading(false);
    }
  }, [configured]);

  useEffect(() => {
    fetchEdgeBrief();
  }, [fetchEdgeBrief, refreshSignal]);

  useEffect(() => {
    if (!configured) return;
    const supabase = createClient();

    supabase
      .from("issue_updates")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(6)
      .then(({ data }) => {
        if (data) setRecentUpdates(data as IssueUpdate[]);
      });

    const channel = supabase
      .channel("peshawar-live-ticker")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "issue_updates" },
        (payload) => {
          const incoming = payload.new as IssueUpdate;
          setRecentUpdates((prev) =>
            prev.some((u) => u.id === incoming.id)
              ? prev
              : [incoming, ...prev].slice(0, 6)
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [configured]);

  if (!configured) return null;

  const statusBadge =
    summary?.pulse_status === "HIGH ALERT"
      ? "border-rose-500/30 bg-rose-500/10 text-rose-300"
      : summary?.pulse_status === "ELEVATED"
        ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
        : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300";

  return (
    <section className="space-y-2">
      {/* Clean shadcn Alert / Summary Card */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/50 px-4 py-3 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-zinc-400">
              Live Edge Brief
            </span>
            {summary && (
              <span
                className={`rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${statusBadge}`}
              >
                {summary.pulse_status}
              </span>
            )}
            {summary && (
              <span className="hidden text-xs text-zinc-500 sm:inline">
                · Top issue type:{" "}
                <span className="text-zinc-300">{summary.top_category}</span> ·{" "}
                <span className="text-zinc-300">{summary.resolution_rate}%</span>{" "}
                resolved
              </span>
            )}
          </div>
          <p className="text-sm text-zinc-200">
            {summary
              ? summary.headline
              : "Loading live Peshawar intelligence summary..."}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {summary?.top_issue_id && (
            <button
              type="button"
              onClick={() => onFocusIssue(summary.top_issue_id!)}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800"
            >
              <span>View #1 Hotspot</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-zinc-400" />
            </button>
          )}
          <button
            type="button"
            onClick={fetchEdgeBrief}
            disabled={loading}
            className="rounded-lg border border-zinc-800 bg-zinc-950 p-1.5 text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-100 disabled:opacity-50"
            title="Refresh Edge summary"
            aria-label="Refresh Edge summary"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Subtle Live Activity Ticker */}
      {recentUpdates.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto rounded-lg border border-zinc-800/80 bg-zinc-950/80 px-3 py-1.5">
          <span className="inline-flex shrink-0 items-center gap-1.5 pr-1 text-[11px] font-medium text-zinc-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Activity
          </span>
          <div className="flex items-center gap-1.5">
            {recentUpdates.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => onFocusIssue(u.issue_id)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900/80 px-2 py-0.5 text-[11px] text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-200"
              >
                <span className="font-medium text-zinc-200">{u.author_name}</span>
                <span className="max-w-[170px] truncate">{u.note}</span>
                <span className="font-mono text-[10px] text-zinc-500">
                  {timeAgo(u.created_at)}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
