"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, RefreshCw, Sparkles } from "lucide-react";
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

  const friendlyStatus =
    summary?.pulse_status === "HIGH ALERT"
      ? {
          label: "Busy right now",
          pillClass: "border-rose-200 bg-rose-50 text-rose-700",
        }
      : summary?.pulse_status === "ELEVATED"
        ? {
            label: "Active today",
            pillClass: "border-amber-200 bg-amber-50 text-amber-800",
          }
        : {
            label: "Calm",
            pillClass: "border-emerald-200 bg-emerald-50 text-emerald-700",
          };

  return (
    <section className="space-y-2.5">
      {/* Warm Community Snapshot Banner */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-stone-200/90 bg-white px-4 py-3.5 shadow-xs sm:flex-row sm:items-center sm:px-5">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <Sparkles className="h-3.5 w-3.5" />
              What&apos;s happening in Peshawar
            </span>
            {summary && (
              <span
                className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${friendlyStatus.pillClass}`}
              >
                {friendlyStatus.label}
              </span>
            )}
            {summary && (
              <span className="hidden text-xs text-stone-500 sm:inline">
                · Most reported:{" "}
                <strong className="font-medium text-stone-700">
                  {summary.top_category}
                </strong>{" "}
                ·{" "}
                <strong className="font-medium text-emerald-700">
                  {summary.resolution_rate}% resolved
                </strong>
              </span>
            )}
          </div>
          <p className="text-sm font-medium text-stone-800">
            {summary
              ? summary.headline
              : "Checking the latest reports from neighborhoods across Peshawar..."}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {summary?.top_issue_id && (
            <button
              type="button"
              onClick={() => onFocusIssue(summary.top_issue_id!)}
              className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-stone-50 px-3.5 py-1.5 text-xs font-semibold text-stone-700 transition hover:border-stone-300 hover:bg-stone-100"
            >
              <span>See top issue</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={fetchEdgeBrief}
            disabled={loading}
            className="rounded-full border border-stone-200 bg-white p-2 text-stone-500 transition hover:bg-stone-50 hover:text-stone-800 disabled:opacity-50"
            title="Refresh city summary"
            aria-label="Refresh city summary"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Friendly Community Activity Strip */}
      {recentUpdates.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto rounded-xl border border-stone-200/80 bg-white/80 px-3 py-2">
          <span className="inline-flex shrink-0 items-center gap-1.5 pr-1 text-xs font-semibold text-stone-600">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Recent activity
          </span>
          <div className="flex items-center gap-1.5">
            {recentUpdates.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => onFocusIssue(u.issue_id)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1 text-[11px] text-stone-600 transition hover:border-emerald-200 hover:bg-emerald-50/60 hover:text-stone-900"
              >
                <span className="font-semibold text-stone-800">{u.author_name}</span>
                <span className="max-w-[175px] truncate">{u.note}</span>
                <span className="text-[10px] text-stone-400">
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
