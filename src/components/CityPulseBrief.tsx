"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowUpRight,
  CheckCircle2,
  Cpu,
  Flame,
  Radio,
  RefreshCw,
  Sparkles,
} from "lucide-react";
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
      // Silently ignore transient edge invoke error
    } finally {
      setLoading(false);
    }
  }, [configured]);

  useEffect(() => {
    fetchEdgeBrief();
  }, [fetchEdgeBrief, refreshSignal]);

  // Live Realtime Activity Ticker subscribed to `issue_updates`
  useEffect(() => {
    if (!configured) return;
    const supabase = createClient();

    supabase
      .from("issue_updates")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(8)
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
              : [incoming, ...prev].slice(0, 8)
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [configured]);

  if (!configured) return null;

  const statusColors =
    summary?.pulse_status === "HIGH ALERT"
      ? "border-rose-500/45 bg-rose-500/15 text-rose-300"
      : summary?.pulse_status === "ELEVATED"
        ? "border-amber-500/45 bg-amber-500/15 text-amber-300"
        : "border-emerald-500/45 bg-emerald-500/15 text-emerald-300";

  return (
    <section className="space-y-2.5">
      {/* Live Supabase Edge Intelligence Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-emerald-500/25 bg-gradient-to-r from-[#0a1816] via-[#0b131a] to-[#0b131a] px-4 py-3 shadow-[0_0_32px_rgba(16,185,129,0.08)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-emerald-500/35 bg-emerald-500/15 text-emerald-300">
              <Cpu className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                  <Sparkles className="h-3 w-3" />
                  Live Edge Civic Brief
                </span>
                {summary && (
                  <span
                    className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold ${statusColors}`}
                  >
                    {summary.pulse_status}
                  </span>
                )}
                {summary && (
                  <span className="hidden text-[11px] text-slate-400 sm:inline">
                    · Top category: <strong className="text-slate-200">{summary.top_category}</strong> ·{" "}
                    <strong className="text-emerald-300">{summary.resolution_rate}%</strong> resolved
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-200 sm:text-sm">
                {summary
                  ? summary.headline
                  : "Analyzing live community confirmations across Peshawar via Supabase Edge Functions..."}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {summary?.top_issue_id && (
              <button
                type="button"
                onClick={() => onFocusIssue(summary.top_issue_id!)}
                className="inline-flex items-center gap-1 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25"
              >
                <span>Inspect #1 Hotspot</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={fetchEdgeBrief}
              disabled={loading}
              className="rounded-xl border border-slate-700/80 bg-slate-900/80 p-1.5 text-slate-400 transition hover:border-emerald-500/40 hover:text-emerald-300 disabled:opacity-50"
              title="Refresh Edge Intelligence Brief"
              aria-label="Refresh Edge Intelligence Brief"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Live Civic Activity Stream Strip */}
      {recentUpdates.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto rounded-xl border border-slate-800/80 bg-slate-950/60 px-3 py-1.5">
          <span className="inline-flex shrink-0 items-center gap-1.5 pr-1 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-400">
            <Radio className="h-3 w-3 animate-pulse" />
            Live Feed
          </span>
          <div className="flex items-center gap-2">
            {recentUpdates.slice(0, 6).map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => onFocusIssue(u.issue_id)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-800/90 bg-slate-900/80 px-2.5 py-1 text-[11px] text-slate-300 transition hover:border-emerald-500/40 hover:text-white"
              >
                {u.update_type === "resolved" ? (
                  <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                ) : u.update_type === "confirmed" ? (
                  <Flame className="h-3 w-3 text-amber-400" />
                ) : (
                  <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
                )}
                <span className="font-medium text-slate-200">{u.author_name}</span>
                <span className="max-w-[190px] truncate text-slate-400">
                  {u.note}
                </span>
                <span className="font-mono text-[10px] text-slate-500">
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
