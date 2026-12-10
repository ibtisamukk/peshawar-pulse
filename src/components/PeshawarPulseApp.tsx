"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import {
  Activity,
  CheckCircle2,
  Flame,
  LogIn,
  LogOut,
  MapPin,
  Plus,
  QrCode,
  Radio,
  Search,
  ShieldAlert,
  TrendingUp,
  Users,
} from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { CATEGORIES } from "@/lib/peshawar-data";
import type { CategoryId, Issue } from "@/lib/types";
import { PeshawarMap } from "./PeshawarMap";
import { IssueCard } from "./IssueCard";
import { ReportIssueModal } from "./ReportIssueModal";
import { AuthModal } from "./AuthModal";
import { IssueDetailDrawer } from "./IssueDetailDrawer";
import { ShareQrModal } from "./ShareQrModal";
import { CityPulseBrief } from "./CityPulseBrief";
import { CategoryIcon } from "./CategoryBadge";

interface PeshawarPulseAppProps {
  initialIssues: Issue[];
}

type PendingAction =
  | { type: "report"; location?: { lat: number; lng: number; area: string } | null }
  | { type: "confirm"; issue: Issue }
  | { type: "status"; issue: Issue };

interface LiveToast {
  id: string;
  message: string;
  tone: "emerald" | "amber" | "rose";
}

function getDisplayName(user: User | null): string {
  if (!user) return "Peshawar Resident";
  const metaName =
    (user.user_metadata?.full_name as string | undefined) ||
    (user.user_metadata?.name as string | undefined);
  if (metaName && metaName.trim()) return metaName.trim();
  if (user.email) return user.email.split("@")[0];
  return `Resident #${user.id.slice(0, 4).toUpperCase()}`;
}

export function PeshawarPulseApp({ initialIssues }: PeshawarPulseAppProps) {
  const configured = isSupabaseConfigured();

  const [issues, setIssues] = useState<Issue[]>(initialIssues);
  const [user, setUser] = useState<User | null>(null);
  const [confirmedIds, setConfirmedIds] = useState<Set<string>>(new Set());
  const [busyIssueIds, setBusyIssueIds] = useState<Set<string>>(new Set());
  const [recentlyUpdatedIds, setRecentlyUpdatedIds] = useState<Set<string>>(new Set());

  // Filters & view controls
  const [statusTab, setStatusTab] = useState<"active" | "resolved" | "all">("active");
  const [selectedCategory, setSelectedCategory] = useState<CategoryId | "all">("all");
  const [selectedArea, setSelectedArea] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"priority" | "newest">("priority");

  // Modals & drawers
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportLocation, setReportLocation] = useState<{
    lat: number;
    lng: number;
    area: string;
  } | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authReason, setAuthReason] = useState<string | undefined>(undefined);
  const [qrModalOpen, setQrModalOpen] = useState(false);

  // Realtime telemetry
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [onlineCount, setOnlineCount] = useState(1);
  const [toasts, setToasts] = useState<LiveToast[]>([]);
  const [edgeRefreshSignal, setEdgeRefreshSignal] = useState(0);

  // Sync deep-link ?issue=<id> on initial load
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const linkedId = params.get("issue");
    if (linkedId) {
      setSelectedIssueId(linkedId);
    }
  }, []);

  // Keep URL query parameter cleanly synced when inspecting an issue
  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (selectedIssueId) {
      url.searchParams.set("issue", selectedIssueId);
    } else {
      url.searchParams.delete("issue");
    }
    window.history.replaceState({}, "", url.toString());
  }, [selectedIssueId]);

  const pendingActionRef = useRef<PendingAction | null>(null);

  const pushToast = useCallback(
    (message: string, tone: LiveToast["tone"] = "emerald") => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [{ id, message, tone }, ...prev].slice(0, 3));
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const flashIssue = useCallback((issueId: string) => {
    setRecentlyUpdatedIds((prev) => new Set(prev).add(issueId));
    setTimeout(() => {
      setRecentlyUpdatedIds((prev) => {
        const next = new Set(prev);
        next.delete(issueId);
        return next;
      });
    }, 1500);
  }, []);

  // Load initial user session + user's existing confirmations
  const loadUserConfirmations = useCallback(async (uid: string) => {
    const supabase = createClient();
    const { data } = await supabase
      .from("issue_confirmations")
      .select("issue_id")
      .eq("user_id", uid);
    if (data) {
      setConfirmedIds(new Set(data.map((r) => r.issue_id as string)));
    }
  }, []);

  // Fetch latest issues from Postgres
  const refreshIssues = useCallback(async () => {
    if (!configured) return;
    const supabase = createClient();
    const { data } = await supabase
      .from("issues")
      .select("*")
      .order("confirmations_count", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(150);
    if (data) {
      setIssues(data as Issue[]);
    }
  }, [configured]);

  useEffect(() => {
    if (!configured) return;
    const supabase = createClient();

    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user ?? null);
      if (data.user) {
        loadUserConfirmations(data.user.id);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (nextUser) {
        loadUserConfirmations(nextUser.id);
      } else {
        setConfirmedIds(new Set());
      }
    });

    // Subscribe to Supabase Realtime Postgres Changes + Live Presence
    const visitorId = `visitor-${Math.random().toString(36).slice(2, 10)}`;
    const channel = supabase
      .channel("peshawar-pulse-live", {
        config: {
          presence: { key: visitorId },
        },
      })
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "issues" },
        (payload) => {
          const created = payload.new as Issue;
          setIssues((prev) => {
            if (prev.some((i) => i.id === created.id)) return prev;
            return [created, ...prev];
          });
          flashIssue(created.id);
          setEdgeRefreshSignal((n) => n + 1);
          pushToast(`New report in ${created.area}: ${created.title}`, "emerald");
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "issues" },
        (payload) => {
          const updated = payload.new as Issue;
          const prevIssue = payload.old as Partial<Issue> | undefined;
          setIssues((prev) =>
            prev.map((i) => (i.id === updated.id ? updated : i))
          );
          flashIssue(updated.id);
          setEdgeRefreshSignal((n) => n + 1);
          if (prevIssue?.status && prevIssue.status !== updated.status) {
            pushToast(
              updated.status === "resolved"
                ? `Resolved in ${updated.area}: ${updated.title}`
                : `Reopened in ${updated.area}: ${updated.title}`,
              updated.status === "resolved" ? "emerald" : "amber"
            );
          } else if (
            typeof prevIssue?.confirmations_count === "number" &&
            updated.confirmations_count > prevIssue.confirmations_count
          ) {
            pushToast(
              `Confirmed active (${updated.confirmations_count}x) · ${updated.area}`,
              "amber"
            );
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "issues" },
        (payload) => {
          const deletedId = (payload.old as { id?: string })?.id;
          if (deletedId) {
            setIssues((prev) => prev.filter((i) => i.id !== deletedId));
          }
        }
      )
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        const count = Object.keys(state).length;
        setOnlineCount(Math.max(1, count));
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          setRealtimeConnected(true);
          await channel.track({
            city: "Peshawar",
            online_at: new Date().toISOString(),
          });
        } else if (status === "CLOSED" || status === "CHANNEL_ERROR") {
          setRealtimeConnected(false);
        }
      });

    refreshIssues();

    return () => {
      subscription.unsubscribe();
      supabase.removeChannel(channel);
    };
  }, [configured, flashIssue, loadUserConfirmations, pushToast, refreshIssues]);

  const executeToggleConfirm = useCallback(
    async (issue: Issue, activeUser: User) => {
      const supabase = createClient();
      const alreadyConfirmed = confirmedIds.has(issue.id);

      setBusyIssueIds((prev) => new Set(prev).add(issue.id));

      // Optimistic instant UI feedback for snappy room voting
      setConfirmedIds((prev) => {
        const next = new Set(prev);
        if (alreadyConfirmed) next.delete(issue.id);
        else next.add(issue.id);
        return next;
      });
      setIssues((prev) =>
        prev.map((i) =>
          i.id === issue.id
            ? {
                ...i,
                confirmations_count: Math.max(
                  0,
                  i.confirmations_count + (alreadyConfirmed ? -1 : 1)
                ),
              }
            : i
        )
      );

      try {
        if (alreadyConfirmed) {
          const { error } = await supabase
            .from("issue_confirmations")
            .delete()
            .eq("issue_id", issue.id)
            .eq("user_id", activeUser.id);
          if (error) throw error;
        } else {
          const { error } = await supabase.from("issue_confirmations").insert({
            issue_id: issue.id,
            user_id: activeUser.id,
          });
          if (error && error.code !== "23505") throw error;

          // Log confirmation in the live timeline
          await supabase.from("issue_updates").insert({
            issue_id: issue.id,
            user_id: activeUser.id,
            author_name: getDisplayName(activeUser),
            update_type: "confirmed",
            note: "Confirmed: still happening right now",
          });
        }
        flashIssue(issue.id);
      } catch (err) {
        // Revert optimistic update on failure
        refreshIssues();
        loadUserConfirmations(activeUser.id);
        pushToast(
          err instanceof Error ? err.message : "Could not update confirmation",
          "rose"
        );
      } finally {
        setBusyIssueIds((prev) => {
          const next = new Set(prev);
          next.delete(issue.id);
          return next;
        });
      }
    },
    [confirmedIds, flashIssue, loadUserConfirmations, pushToast, refreshIssues]
  );

  const executeToggleStatus = useCallback(
    async (issue: Issue, activeUser: User, note?: string) => {
      const supabase = createClient();
      const nextStatus = issue.status === "resolved" ? "active" : "resolved";

      setBusyIssueIds((prev) => new Set(prev).add(issue.id));
      try {
        const { data, error } = await supabase.rpc("set_issue_status", {
          p_issue_id: issue.id,
          p_status: nextStatus,
          p_note: note ?? "",
          p_author_name: getDisplayName(activeUser),
        });
        if (error) throw error;
        if (data) {
          setIssues((prev) =>
            prev.map((i) => (i.id === issue.id ? (data as Issue) : i))
          );
        }
        flashIssue(issue.id);
      } catch (err) {
        pushToast(
          err instanceof Error ? err.message : "Could not change issue status",
          "rose"
        );
      } finally {
        setBusyIssueIds((prev) => {
          const next = new Set(prev);
          next.delete(issue.id);
          return next;
        });
      }
    },
    [flashIssue, pushToast]
  );

  function requireAuthFor(action: PendingAction, reason: string) {
    pendingActionRef.current = action;
    setAuthReason(reason);
    setAuthModalOpen(true);
  }

  async function handleAuthSuccess() {
    const supabase = createClient();
    const { data } = await supabase.auth.getUser();
    const freshUser = data.user;
    if (!freshUser) return;
    setUser(freshUser);
    await loadUserConfirmations(freshUser.id);

    const pending = pendingActionRef.current;
    pendingActionRef.current = null;
    if (!pending) return;

    if (pending.type === "report") {
      setReportLocation(pending.location ?? null);
      setReportModalOpen(true);
    } else if (pending.type === "confirm") {
      executeToggleConfirm(pending.issue, freshUser);
    } else if (pending.type === "status") {
      executeToggleStatus(pending.issue, freshUser);
    }
  }

  function handleOpenReport(location?: { lat: number; lng: number; area: string } | null) {
    if (!user) {
      requireAuthFor(
        { type: "report", location: location ?? null },
        "Sign in with 1 click to report a local problem in Peshawar."
      );
      return;
    }
    setReportLocation(location ?? null);
    setReportModalOpen(true);
  }

  function handleToggleConfirm(issue: Issue) {
    if (!user) {
      requireAuthFor(
        { type: "confirm", issue },
        `Sign in with 1 click to confirm "${issue.title}" is still happening.`
      );
      return;
    }
    executeToggleConfirm(issue, user);
  }

  function handleToggleStatus(issue: Issue, note?: string) {
    if (!user) {
      requireAuthFor(
        { type: "status", issue },
        "Sign in with 1 click to update this issue's resolution status."
      );
      return;
    }
    executeToggleStatus(issue, user, note);
  }

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    setUser(null);
    setConfirmedIds(new Set());
    pushToast("Signed out", "emerald");
  }

  // Computed City Intelligence Metrics
  const stats = useMemo(() => {
    const active = issues.filter((i) => i.status === "active");
    const resolved = issues.filter((i) => i.status === "resolved");
    const totalConfirmations = issues.reduce(
      (sum, i) => sum + i.confirmations_count,
      0
    );
    const critical = active.filter((i) => i.confirmations_count >= 3).length;

    const areaMap = new Map<string, { area: string; active: number; confirmations: number }>();
    for (const item of active) {
      const existing = areaMap.get(item.area) || {
        area: item.area,
        active: 0,
        confirmations: 0,
      };
      existing.active += 1;
      existing.confirmations += item.confirmations_count;
      areaMap.set(item.area, existing);
    }
    const topAreas = Array.from(areaMap.values())
      .sort((a, b) => b.confirmations - a.confirmations)
      .slice(0, 4);

    return {
      activeCount: active.length,
      resolvedCount: resolved.length,
      totalConfirmations,
      criticalCount: critical,
      topAreas,
    };
  }, [issues]);

  // Filtered + Priority-Ranked Issues
  const filteredIssues = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return issues
      .filter((item) => {
        if (statusTab !== "all" && item.status !== statusTab) return false;
        if (selectedCategory !== "all" && item.category !== selectedCategory)
          return false;
        if (selectedArea && item.area !== selectedArea) return false;
        if (q) {
          const hay = `${item.title} ${item.description} ${item.area} ${item.location_detail}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "newest") {
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        }
        // Priority sort: Active first, then highest Community Verification confirmations, then newest
        if (a.status !== b.status) return a.status === "active" ? -1 : 1;
        if (b.confirmations_count !== a.confirmations_count) {
          return b.confirmations_count - a.confirmations_count;
        }
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
  }, [issues, searchQuery, selectedArea, selectedCategory, sortBy, statusTab]);

  // Issues shown on the map respect category/area/status filters so clicking filters highlights the map cleanly
  const mapIssues = useMemo(() => {
    return issues.filter((item) => {
      if (statusTab !== "all" && item.status !== statusTab) return false;
      if (selectedCategory !== "all" && item.category !== selectedCategory) return false;
      if (selectedArea && item.area !== selectedArea) return false;
      return true;
    });
  }, [issues, selectedArea, selectedCategory, statusTab]);

  const selectedIssue = useMemo(
    () => issues.find((i) => i.id === selectedIssueId) ?? null,
    [issues, selectedIssueId]
  );

  return (
    <div className="min-h-screen pb-14">
      {/* Sticky Command Header */}
      <header className="sticky top-0 z-40 border-b border-emerald-500/15 bg-[#070b0f]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-400/50 bg-gradient-to-br from-emerald-500/25 to-slate-950 shadow-[0_0_24px_rgba(16,185,129,0.28)]">
              <Radio className="h-5 w-5 text-emerald-300" />
              <span className="absolute -right-1 -top-1 flex h-3 w-3">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-500" />
              </span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-white">
                  Peshawar Pulse
                </h1>
                <span className="hidden rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-300 sm:inline-block">
                  Live Civic Intel
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Report local problems · Confirm what&apos;s{" "}
                <span className="text-amber-300">Still happening</span> in real time
              </p>
            </div>
          </div>

          {/* Right Live Telemetry + Actions */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Supabase Realtime Presence Counter */}
            <div
              className="hidden items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-1.5 text-xs md:flex"
              title="Connected via Supabase Realtime Presence"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  realtimeConnected ? "bg-emerald-400 animate-pulse" : "bg-amber-400"
                }`}
              />
              <Users className="h-3.5 w-3.5 text-slate-400" />
              <span className="font-mono font-semibold text-white">{onlineCount}</span>
              <span className="text-slate-400">live</span>
            </div>

            <button
              type="button"
              onClick={() => setQrModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/90 bg-slate-900/90 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-emerald-500/50 hover:text-emerald-200"
              title="Show Live QR Code for audience & judges"
            >
              <QrCode className="h-4 w-4 text-emerald-400" />
              <span className="hidden sm:inline">Live QR</span>
            </button>

            {user ? (
              <div className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/80 pl-3 pr-1.5 py-1 text-xs">
                <span className="max-w-[110px] truncate font-medium text-emerald-200">
                  {getDisplayName(user)}
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
                  title="Sign out"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  pendingActionRef.current = null;
                  setAuthReason(undefined);
                  setAuthModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-emerald-500/50 hover:text-white"
              >
                <LogIn className="h-3.5 w-3.5 text-emerald-400" />
                <span>Sign In</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleOpenReport(null)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 shadow-[0_0_24px_rgba(16,185,129,0.4)] transition hover:bg-emerald-400 active:scale-95 sm:text-sm"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>Report Issue</span>
            </button>
          </div>
        </div>
      </header>

      {/* Live Toast Feed (Realtime Broadcast Notifications) */}
      {toasts.length > 0 && (
        <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex max-w-sm flex-col gap-2">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium shadow-2xl backdrop-blur-md ${
                t.tone === "amber"
                  ? "border-amber-500/50 bg-slate-950/95 text-amber-200"
                  : t.tone === "rose"
                    ? "border-rose-500/50 bg-slate-950/95 text-rose-200"
                    : "border-emerald-500/50 bg-slate-950/95 text-emerald-200"
              }`}
            >
              <Radio className="h-3.5 w-3.5 shrink-0 animate-pulse" />
              <span className="line-clamp-2">{t.message}</span>
            </div>
          ))}
        </div>
      )}

      <main className="mx-auto max-w-7xl space-y-6 px-4 pt-5 sm:px-6">
        {!configured && (
          <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-200">
            Configure <code>NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
            <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to connect live Postgres, Realtime,
            Auth, and Storage.
          </div>
        )}

        {/* Live Edge Intelligence Brief & Realtime Activity Ticker */}
        <CityPulseBrief
          refreshSignal={edgeRefreshSignal}
          onFocusIssue={(id) => setSelectedIssueId(id)}
        />

        {/* City Intelligence KPI Strip */}
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-800/90 bg-slate-900/65 p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Active Issues</span>
              <Activity className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold text-white">
                {stats.activeCount}
              </span>
              <span className="text-xs text-emerald-400">live across Peshawar</span>
            </div>
          </div>

          <div className="rounded-2xl border border-amber-500/25 bg-amber-500/5 p-4">
            <div className="flex items-center justify-between text-xs text-amber-200/80">
              <span>Still Happening</span>
              <Flame className="h-4 w-4 text-amber-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold text-amber-300">
                {stats.totalConfirmations}
              </span>
              <span className="text-xs text-slate-400">community verifications</span>
            </div>
          </div>

          <div className="rounded-2xl border border-rose-500/25 bg-rose-500/5 p-4">
            <div className="flex items-center justify-between text-xs text-rose-200/80">
              <span>Verified Hotspots</span>
              <ShieldAlert className="h-4 w-4 text-rose-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold text-rose-300">
                {stats.criticalCount}
              </span>
              <span className="text-xs text-slate-400">3+ residents confirmed</span>
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-4">
            <div className="flex items-center justify-between text-xs text-emerald-200/80">
              <span>Resolved Issues</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold text-emerald-300">
                {stats.resolvedCount}
              </span>
              <span className="text-xs text-slate-400">marked fixed</span>
            </div>
          </div>
        </section>

        {/* Main Split Command Workspace: Live Map + Trending Areas (Left) | Verified Priority Feed (Right) */}
        <section className="grid gap-6 lg:grid-cols-12">
          {/* Left Column: Live Peshawar Pulse Map + Top Affected Neighborhoods */}
          <div className="space-y-4 lg:col-span-7">
            <PeshawarMap
              issues={mapIssues}
              selectedIssueId={selectedIssueId}
              selectedArea={selectedArea}
              onSelectIssue={(issue) => setSelectedIssueId(issue.id)}
              onSelectArea={setSelectedArea}
              onQuickReportAtLocation={(coords) => handleOpenReport(coords)}
              recentlyUpdatedIds={recentlyUpdatedIds}
            />

            {/* Trending Neighborhoods Intelligence Panel */}
            <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-4">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-emerald-400" />
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                    Top Affected Neighborhoods Right Now
                  </h2>
                </div>
                <span className="text-[11px] text-slate-500">
                  Ranked by live confirmations
                </span>
              </div>

              {stats.topAreas.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No active hotspots yet — report a local issue to light up the city pulse!
                </p>
              ) : (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {stats.topAreas.map((item, idx) => {
                    const maxConf = stats.topAreas[0]?.confirmations || 1;
                    const widthPct = Math.max(
                      14,
                      Math.round((item.confirmations / maxConf) * 100)
                    );
                    const isActive = selectedArea === item.area;
                    return (
                      <button
                        key={item.area}
                        type="button"
                        onClick={() =>
                          setSelectedArea(isActive ? null : item.area)
                        }
                        className={`rounded-xl border p-3 text-left transition ${
                          isActive
                            ? "border-emerald-400/60 bg-emerald-500/10"
                            : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                            <span className="font-mono text-[11px] text-emerald-400">
                              0{idx + 1}
                            </span>
                            <MapPin className="h-3 w-3 text-slate-400" />
                            {item.area}
                          </span>
                          <span className="font-mono text-[11px] text-amber-300">
                            {item.confirmations} verified
                          </span>
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-400 transition-all duration-500"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                        <p className="mt-1.5 text-[11px] text-slate-400">
                          {item.active} active {item.active === 1 ? "report" : "reports"}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Priority-Ranked Community Verification Feed */}
          <div className="flex flex-col space-y-3 lg:col-span-5">
            {/* Feed Controls */}
            <div className="space-y-2.5 rounded-2xl border border-slate-800/90 bg-slate-900/70 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-xl bg-slate-950/80 p-1">
                  {(
                    [
                      { id: "active", label: `Active (${stats.activeCount})` },
                      { id: "resolved", label: `Resolved (${stats.resolvedCount})` },
                      { id: "all", label: "All" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setStatusTab(tab.id)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                        statusTab === tab.id
                          ? "bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-500/40"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as "priority" | "newest")}
                  className="rounded-lg border border-slate-700 bg-slate-950/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 focus:border-emerald-400 focus:outline-none"
                  aria-label="Sort issues"
                >
                  <option value="priority">Sort: Most Verified</option>
                  <option value="newest">Sort: Newest First</option>
                </select>
              </div>

              {/* Search Input */}
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search University Town, Hayatabad, potholes, water..."
                  className="w-full rounded-xl border border-slate-800 bg-slate-950/80 py-2 pl-8 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                />
              </div>

              {/* Category Filter Chips */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                <button
                  type="button"
                  onClick={() => setSelectedCategory("all")}
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                    selectedCategory === "all"
                      ? "bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-500/40"
                      : "bg-slate-950/80 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  All Types
                </button>
                {CATEGORIES.map((cat) => {
                  const active = selectedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() =>
                        setSelectedCategory(active ? "all" : cat.id)
                      }
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                        active
                          ? `${cat.bgClass} ${cat.textClass} ${cat.borderClass}`
                          : "border-slate-800 bg-slate-950/70 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <CategoryIcon category={cat.id} className="h-3 w-3" />
                      <span>{cat.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Issue List */}
            <div className="space-y-3 lg:max-h-[760px] lg:overflow-y-auto lg:pr-1">
              {filteredIssues.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-8 text-center">
                  <Radio className="mx-auto h-8 w-8 text-emerald-500/60" />
                  <h3 className="mt-3 text-sm font-semibold text-white">
                    No matching reports right now
                  </h3>
                  <p className="mt-1 text-xs text-slate-400">
                    Clear your filters or be the first to report an issue in this area.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleOpenReport(null)}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                  >
                    <Plus className="h-4 w-4" />
                    Report First Issue
                  </button>
                </div>
              ) : (
                filteredIssues.map((issue, idx) => (
                  <IssueCard
                    key={issue.id}
                    issue={issue}
                    rank={
                      statusTab === "active" && sortBy === "priority"
                        ? idx + 1
                        : undefined
                    }
                    isConfirmedByMe={confirmedIds.has(issue.id)}
                    isBusy={busyIssueIds.has(issue.id)}
                    isHighlighted={recentlyUpdatedIds.has(issue.id)}
                    isSelected={selectedIssueId === issue.id}
                    onToggleConfirm={handleToggleConfirm}
                    onToggleStatus={(i) => handleToggleStatus(i)}
                    onOpenDetail={(i) => setSelectedIssueId(i.id)}
                  />
                ))
              )}
            </div>
          </div>
        </section>

        {/* Compact Footer Showing Verified Supabase Architecture */}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-5 text-xs text-slate-500">
          <span>
            <strong className="text-slate-300">Peshawar Pulse</strong> · Built live for
            Supabase Builder Day Peshawar
          </span>
          <span className="font-mono text-[11px] text-emerald-400/80">
            Powered by Supabase Postgres · Realtime · Auth · Storage · Edge Functions
          </span>
        </footer>
      </main>

      {/* Mobile Floating Quick Action Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-2 border-t border-emerald-500/20 bg-[#070b0f]/95 px-4 py-2.5 backdrop-blur-lg sm:hidden">
        <button
          type="button"
          onClick={() => setQrModalOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200"
        >
          <QrCode className="h-4 w-4 text-emerald-400" />
          <span>QR</span>
        </button>
        <div className="flex items-center gap-1.5 text-xs text-slate-300">
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="font-mono font-bold text-white">{onlineCount}</span>
          <span className="text-slate-400">live</span>
        </div>
        <button
          type="button"
          onClick={() => handleOpenReport(null)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 shadow-[0_0_20px_rgba(16,185,129,0.4)]"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" />
          <span>Report Issue</span>
        </button>
      </div>

      {/* Modals & Drawers */}
      <ReportIssueModal
        isOpen={reportModalOpen}
        userId={user?.id ?? null}
        userName={getDisplayName(user)}
        initialLocation={reportLocation}
        onClose={() => setReportModalOpen(false)}
        onCreated={(created) => {
          setIssues((prev) =>
            prev.some((i) => i.id === created.id) ? prev : [created, ...prev]
          );
          setConfirmedIds((prev) => new Set(prev).add(created.id));
          setSelectedIssueId(created.id);
          flashIssue(created.id);
        }}
        onRequireAuth={(reason) => {
          setReportModalOpen(false);
          requireAuthFor({ type: "report", location: reportLocation }, reason);
        }}
      />

      <AuthModal
        isOpen={authModalOpen}
        reason={authReason}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={handleAuthSuccess}
      />

      <IssueDetailDrawer
        issue={selectedIssue}
        userId={user?.id ?? null}
        userName={getDisplayName(user)}
        isConfirmedByMe={selectedIssue ? confirmedIds.has(selectedIssue.id) : false}
        isBusy={selectedIssue ? busyIssueIds.has(selectedIssue.id) : false}
        onClose={() => setSelectedIssueId(null)}
        onToggleConfirm={handleToggleConfirm}
        onToggleStatus={handleToggleStatus}
        onRequireAuth={(reason) => {
          pendingActionRef.current = null;
          setAuthReason(reason);
          setAuthModalOpen(true);
        }}
      />

      <ShareQrModal
        isOpen={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        onlineCount={onlineCount}
        activeCount={stats.activeCount}
      />
    </div>
  );
}
