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

  // Filters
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

  const pendingActionRef = useRef<PendingAction | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const linkedId = params.get("issue");
    if (linkedId) {
      setSelectedIssueId(linkedId);
    }
  }, []);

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
        "Sign in with 1 click to update this issue's status."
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
        if (a.status !== b.status) return a.status === "active" ? -1 : 1;
        if (b.confirmations_count !== a.confirmations_count) {
          return b.confirmations_count - a.confirmations_count;
        }
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
  }, [issues, searchQuery, selectedArea, selectedCategory, sortBy, statusTab]);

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
    <div className="min-h-screen bg-zinc-950 pb-24 text-zinc-50 sm:pb-12">
      {/* Clean shadcn Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-zinc-800/90 bg-zinc-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-emerald-400">
              <Radio className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-semibold tracking-tight text-zinc-50 sm:text-lg">
                  Peshawar Pulse
                </h1>
                <span className="hidden rounded-md border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[11px] font-medium text-zinc-400 sm:inline-block">
                  Live Civic Map
                </span>
              </div>
              <p className="hidden text-xs text-zinc-400 sm:block">
                Report local problems and verify what&apos;s still happening in real time.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div
              className="hidden items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/70 px-2.5 py-1.5 text-xs md:flex"
              title="Live residents connected via Supabase Realtime Presence"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  realtimeConnected ? "bg-emerald-500" : "bg-amber-500"
                }`}
              />
              <Users className="h-3.5 w-3.5 text-zinc-400" />
              <span className="font-mono font-medium tabular-nums text-zinc-200">
                {onlineCount}
              </span>
              <span className="text-zinc-500">online</span>
            </div>

            <button
              type="button"
              onClick={() => setQrModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:bg-zinc-800 hover:text-zinc-100 sm:px-3 sm:py-2"
              title="Show QR code for audience"
            >
              <QrCode className="h-3.5 w-3.5 text-zinc-400" />
              <span className="hidden sm:inline">Live QR</span>
            </button>

            {user ? (
              <div className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 pl-2.5 pr-1 py-1 text-xs">
                <span className="max-w-[96px] truncate font-medium text-zinc-200 sm:max-w-[130px]">
                  {getDisplayName(user)}
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="rounded p-1 text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-100"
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
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-800 sm:py-2"
              >
                <LogIn className="h-3.5 w-3.5 text-zinc-400" />
                <span>Sign In</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleOpenReport(null)}
              className="hidden items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 active:scale-[0.98] sm:inline-flex"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
              <span>Report Issue</span>
            </button>
          </div>
        </div>
      </header>

      {/* Subtle Realtime Notifications */}
      {toasts.length > 0 && (
        <div className="pointer-events-none fixed bottom-20 right-4 z-50 flex max-w-xs flex-col gap-2 sm:bottom-4 sm:max-w-sm">
          {toasts.map((t) => (
            <div
              key={t.id}
              className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/95 px-3.5 py-2.5 text-xs font-medium text-zinc-100 shadow-lg backdrop-blur"
            >
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  t.tone === "amber"
                    ? "bg-amber-400"
                    : t.tone === "rose"
                      ? "bg-rose-400"
                      : "bg-emerald-400"
                }`}
              />
              <span className="line-clamp-2">{t.message}</span>
            </div>
          ))}
        </div>
      )}

      <main className="mx-auto max-w-7xl space-y-5 px-4 pt-5 sm:px-6">
        {!configured && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
            Configure <code>NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
            <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to connect Supabase.
          </div>
        )}

        {/* Edge Brief + Realtime Activity Strip */}
        <CityPulseBrief
          refreshSignal={edgeRefreshSignal}
          onFocusIssue={(id) => setSelectedIssueId(id)}
        />

        {/* Clean 4-Card shadcn Metric Strip */}
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
            <div className="flex items-center justify-between text-xs font-medium text-zinc-400">
              <span>Active Issues</span>
              <Activity className="h-4 w-4 text-zinc-500" />
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums text-zinc-50">
              {stats.activeCount}
            </p>
            <p className="mt-0.5 text-xs text-zinc-500">Live across Peshawar</p>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
            <div className="flex items-center justify-between text-xs font-medium text-zinc-400">
              <span>Verifications</span>
              <Flame className="h-4 w-4 text-amber-400" />
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums text-zinc-50">
              {stats.totalConfirmations}
            </p>
            <p className="mt-0.5 text-xs text-zinc-500">&ldquo;Still happening&rdquo; votes</p>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
            <div className="flex items-center justify-between text-xs font-medium text-zinc-400">
              <span>Verified Hotspots</span>
              <ShieldAlert className="h-4 w-4 text-rose-400" />
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums text-zinc-50">
              {stats.criticalCount}
            </p>
            <p className="mt-0.5 text-xs text-zinc-500">3+ confirmations</p>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
            <div className="flex items-center justify-between text-xs font-medium text-zinc-400">
              <span>Resolved</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums text-zinc-50">
              {stats.resolvedCount}
            </p>
            <p className="mt-0.5 text-xs text-zinc-500">Marked fixed</p>
          </div>
        </section>

        {/* Responsive Main Layout: Map + Neighborhoods (Left) | Issue Feed (Right) */}
        <section className="grid items-start gap-6 lg:grid-cols-12">
          {/* Left Column */}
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

            {/* Trending Neighborhoods */}
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-zinc-400" />
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                    Top Affected Areas
                  </h2>
                </div>
                <span className="text-xs text-zinc-500">By confirmations</span>
              </div>

              {stats.topAreas.length === 0 ? (
                <p className="text-xs text-zinc-500">
                  No active hotspots yet.
                </p>
              ) : (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {stats.topAreas.map((item, idx) => {
                    const maxConf = stats.topAreas[0]?.confirmations || 1;
                    const widthPct = Math.max(
                      12,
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
                        className={`rounded-lg border p-3 text-left transition ${
                          isActive
                            ? "border-emerald-500/50 bg-emerald-500/10"
                            : "border-zinc-800 bg-zinc-950/60 hover:border-zinc-700"
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-1.5 font-medium text-zinc-100">
                            <span className="font-mono text-[11px] text-zinc-500">
                              0{idx + 1}
                            </span>
                            <MapPin className="h-3 w-3 text-zinc-400" />
                            {item.area}
                          </span>
                          <span className="font-mono text-[11px] text-zinc-300">
                            {item.confirmations} verified
                          </span>
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                          <div
                            className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                        <p className="mt-1.5 text-[11px] text-zinc-500">
                          {item.active} active{" "}
                          {item.active === 1 ? "report" : "reports"}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Priority Feed */}
          <div className="flex flex-col space-y-3 lg:col-span-5">
            <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/50 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-950 p-1">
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
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                        statusTab === tab.id
                          ? "bg-zinc-800 text-zinc-100"
                          : "text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as "priority" | "newest")}
                  className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs font-medium text-zinc-300 focus:border-emerald-500 focus:outline-none"
                  aria-label="Sort issues"
                >
                  <option value="priority">Most Verified</option>
                  <option value="newest">Newest First</option>
                </select>
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search area, street, or issue..."
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950 py-2 pl-8 pr-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                <button
                  type="button"
                  onClick={() => setSelectedCategory("all")}
                  className={`shrink-0 rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                    selectedCategory === "all"
                      ? "bg-zinc-100 text-zinc-950"
                      : "border border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200"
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
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium transition ${
                        active
                          ? "border-zinc-100 bg-zinc-100 text-zinc-950"
                          : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                      }`}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: cat.dotColor }}
                      />
                      <span>{cat.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3 lg:max-h-[720px] lg:overflow-y-auto lg:pr-1">
              {filteredIssues.length === 0 ? (
                <div className="rounded-xl border border-dashed border-zinc-800 bg-zinc-900/30 p-8 text-center">
                  <p className="text-sm font-medium text-zinc-200">
                    No matching reports found
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">
                    Adjust your filters or submit a new report.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleOpenReport(null)}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Report Issue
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

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 pt-5 text-xs text-zinc-500">
          <span>
            <span className="font-medium text-zinc-300">Peshawar Pulse</span> ·
            Supabase Builder Day Peshawar
          </span>
          <span className="font-mono text-[11px] text-zinc-500">
            Postgres · Realtime · Auth · Storage · Edge Functions
          </span>
        </footer>
      </main>

      {/* Mobile Bottom Action Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-2 border-t border-zinc-800 bg-zinc-950/95 px-4 py-2.5 backdrop-blur-md sm:hidden">
        <button
          type="button"
          onClick={() => setQrModalOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200"
        >
          <QrCode className="h-4 w-4 text-zinc-400" />
          <span>QR</span>
        </button>
        <div className="flex items-center gap-1.5 text-xs text-zinc-400">
          <span
            className={`h-2 w-2 rounded-full ${
              realtimeConnected ? "bg-emerald-500" : "bg-amber-500"
            }`}
          />
          <span className="font-mono font-semibold text-zinc-100">
            {onlineCount}
          </span>
          <span>online</span>
        </div>
        <button
          type="button"
          onClick={() => handleOpenReport(null)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950"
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
