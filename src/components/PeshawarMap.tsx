"use client";

import { useState, type MouseEvent } from "react";
import { CheckCircle2, Crosshair, MapPin, Radio, Sparkles } from "lucide-react";
import {
  CATEGORY_MAP,
  PESHAWAR_NEIGHBORHOODS,
  findNearestNeighborhood,
  getSeverityLevel,
  projectToMap,
  unprojectFromMap,
} from "@/lib/peshawar-data";
import type { Issue } from "@/lib/types";

interface PeshawarMapProps {
  issues: Issue[];
  selectedIssueId: string | null;
  selectedArea: string | null;
  onSelectIssue: (issue: Issue) => void;
  onSelectArea: (area: string | null) => void;
  onQuickReportAtLocation: (coords: {
    lat: number;
    lng: number;
    area: string;
  }) => void;
  recentlyUpdatedIds: Set<string>;
}

// Major Peshawar road arteries projected cleanly onto 0..100 SVG space
const ROAD_ARTERIES: { name: string; points: [number, number][]; primary?: boolean }[] = [
  {
    name: "University Rd / GT Rd (BRT Spine)",
    primary: true,
    points: [
      [33.9912, 71.4485], // Hayatabad
      [33.9998, 71.4805], // Board Bazaar
      [34.0005, 71.4985], // University Town
      [34.0022, 71.5125], // Tehkal
      [34.0052, 71.5392], // Cantt
      [34.0095, 71.5735], // Qissa Khwani
      [34.0172, 71.5922], // Gulbahar
    ],
  },
  {
    name: "Ring Road Orbital",
    primary: true,
    points: [
      [33.9912, 71.4485], // Hayatabad
      [33.9765, 71.479],
      [33.9725, 71.5345], // Ring Road South
      [33.978, 71.582],
      [34.0172, 71.5922], // Gulbahar
      [34.0342, 71.5845], // Dalazak
    ],
  },
  {
    name: "Warsak Road",
    points: [
      [34.0052, 71.5392],
      [34.022, 71.525],
      [34.0345, 71.5185],
    ],
  },
  {
    name: "Kohat Road",
    points: [
      [34.0012, 71.5455],
      [33.982, 71.556],
      [33.9628, 71.5655],
    ],
  },
];

function buildPolyline(points: [number, number][]): string {
  return points
    .map(([lat, lng]) => {
      const { x, y } = projectToMap(lat, lng);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

export function PeshawarMap({
  issues,
  selectedIssueId,
  selectedArea,
  onSelectIssue,
  onSelectArea,
  onQuickReportAtLocation,
  recentlyUpdatedIds,
}: PeshawarMapProps) {
  const [hoveredIssue, setHoveredIssue] = useState<Issue | null>(null);
  const [pinDropMode, setPinDropMode] = useState(false);

  const activeIssues = issues.filter((i) => i.status === "active");

  // Compute issue counts per neighborhood for subtle hotspot halos
  const areaCounts = activeIssues.reduce<Record<string, number>>((acc, item) => {
    acc[item.area] = (acc[item.area] || 0) + item.confirmations_count;
    return acc;
  }, {});

  function handleCanvasClick(e: MouseEvent<HTMLDivElement>) {
    if (!pinDropMode) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const yPct = ((e.clientY - rect.top) / rect.height) * 100;
    const coords = unprojectFromMap(xPct, yPct);
    const nearest = findNearestNeighborhood(coords.lat, coords.lng);
    setPinDropMode(false);
    onQuickReportAtLocation({
      lat: coords.lat,
      lng: coords.lng,
      area: nearest.name,
    });
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-emerald-500/20 bg-[#081016]/90 shadow-[0_0_50px_rgba(16,185,129,0.08)]">
      {/* Map Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-slate-950/60 px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
          </span>
          <span className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
            Peshawar Live Pulse Map
          </span>
          <span className="hidden text-xs text-slate-400 sm:inline">
            · 34.0151° N, 71.5249° E
          </span>
        </div>

        <div className="flex items-center gap-2">
          {selectedArea && (
            <button
              type="button"
              onClick={() => onSelectArea(null)}
              className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-200 transition hover:bg-emerald-500/25"
            >
              Area: {selectedArea} ×
            </button>
          )}
          <button
            type="button"
            onClick={() => setPinDropMode((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
              pinDropMode
                ? "border-emerald-400 bg-emerald-500 text-slate-950 shadow-[0_0_16px_rgba(16,185,129,0.5)]"
                : "border-slate-700 bg-slate-900/80 text-slate-200 hover:border-emerald-500/50 hover:text-emerald-200"
            }`}
          >
            <Crosshair className="h-3.5 w-3.5" />
            {pinDropMode ? "Tap map to drop pin" : "Pin on map"}
          </button>
        </div>
      </div>

      {/* Interactive Civic Radar Canvas */}
      <div
        onClick={handleCanvasClick}
        className={`relative aspect-[16/10] w-full select-none overflow-hidden sm:aspect-[16/9] ${
          pinDropMode ? "cursor-crosshair" : "cursor-default"
        }`}
        style={{
          backgroundImage:
            "radial-gradient(circle at 48% 48%, rgba(16,185,129,0.12) 0%, rgba(8,16,22,0.96) 65%), linear-gradient(to right, rgba(148,163,184,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.06) 1px, transparent 1px)",
          backgroundSize: "100% 100%, 36px 36px, 36px 36px",
        }}
      >
        {/* Subtle Rotating Radar Sweep for Live Visual Motion */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden opacity-25">
          <div
            className="animate-radar-sweep h-[140%] w-[140%] rounded-full"
            style={{
              background:
                "conic-gradient(from 0deg, rgba(16,185,129,0.28) 0deg, rgba(16,185,129,0) 55deg, rgba(16,185,129,0) 360deg)",
            }}
          />
        </div>

        {/* Concentric Distance Rings + Peshawar Road Arteries SVG */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <circle
            cx="50"
            cy="50"
            r="20"
            fill="none"
            stroke="rgba(16,185,129,0.12)"
            strokeWidth="0.25"
            strokeDasharray="1 1.5"
          />
          <circle
            cx="50"
            cy="50"
            r="38"
            fill="none"
            stroke="rgba(16,185,129,0.1)"
            strokeWidth="0.25"
            strokeDasharray="1 1.5"
          />

          {ROAD_ARTERIES.map((road) => (
            <g key={road.name}>
              <polyline
                points={buildPolyline(road.points)}
                fill="none"
                stroke={
                  road.primary
                    ? "rgba(52, 211, 153, 0.24)"
                    : "rgba(148, 163, 184, 0.18)"
                }
                strokeWidth={road.primary ? "0.75" : "0.45"}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          ))}
        </svg>

        {/* Neighborhood Anchor Labels + Click-to-Filter */}
        {PESHAWAR_NEIGHBORHOODS.map((n) => {
          const { x, y } = projectToMap(n.lat, n.lng);
          const heat = areaCounts[n.name] || 0;
          const isSelected = selectedArea === n.name;
          return (
            <button
              key={n.name}
              type="button"
              onClick={(ev) => {
                if (pinDropMode) return;
                ev.stopPropagation();
                onSelectArea(isSelected ? null : n.name);
              }}
              style={{ left: `${x}%`, top: `${y}%` }}
              className="group absolute -translate-x-1/2 -translate-y-1/2 text-left"
              title={`${n.name} (${n.zone}) — click to filter`}
            >
              {heat > 0 && (
                <span
                  className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-400/10 blur-md"
                  style={{
                    width: `${Math.min(84, 28 + heat * 6)}px`,
                    height: `${Math.min(84, 28 + heat * 6)}px`,
                  }}
                />
              )}
              <span
                className={`relative inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium tracking-tight transition sm:text-[11px] ${
                  isSelected
                    ? "border border-emerald-400/60 bg-emerald-500/25 text-emerald-100"
                    : "bg-slate-950/60 text-slate-400 hover:bg-slate-900/90 hover:text-slate-100"
                }`}
              >
                <span className="h-1 w-1 rounded-full bg-slate-500 group-hover:bg-emerald-400" />
                {n.name}
              </span>
            </button>
          );
        })}

        {/* Live Issue Pulse Pins */}
        {issues.map((issue) => {
          const { x, y } = projectToMap(issue.lat, issue.lng);
          const severity = getSeverityLevel(issue.confirmations_count, issue.status);
          const cat = CATEGORY_MAP[issue.category] ?? CATEGORY_MAP.other;
          const isSelected = selectedIssueId === issue.id;
          const isJustUpdated = recentlyUpdatedIds.has(issue.id);
          const isResolved = issue.status === "resolved";

          // Visual prominence scales dynamically with Community Verification confirmations
          const coreSize = isResolved
            ? 14
            : Math.min(28, 13 + Math.floor(issue.confirmations_count * 1.8));

          return (
            <button
              key={issue.id}
              type="button"
              onClick={(ev) => {
                if (pinDropMode) return;
                ev.stopPropagation();
                onSelectIssue(issue);
              }}
              onMouseEnter={() => setHoveredIssue(issue)}
              onMouseLeave={() =>
                setHoveredIssue((curr) => (curr?.id === issue.id ? null : curr))
              }
              style={{ left: `${x}%`, top: `${y}%` }}
              className={`group absolute -translate-x-1/2 -translate-y-1/2 transition-transform duration-300 ${
                isSelected ? "z-30 scale-125" : "z-20 hover:z-30 hover:scale-125"
              }`}
              aria-label={`${issue.title} (${issue.confirmations_count} confirmations)`}
            >
              {/* Animated Sonar Ring for Active Issues */}
              {!isResolved && (
                <span
                  className="animate-pulse-ring pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full"
                  style={{
                    width: `${coreSize + 14}px`,
                    height: `${coreSize + 14}px`,
                    backgroundColor: `${severity.ringColor}40`,
                    border: `1px solid ${severity.ringColor}`,
                  }}
                />
              )}

              {/* Extra burst ring when updated in Realtime */}
              {isJustUpdated && (
                <span
                  className="pointer-events-none absolute left-1/2 top-1/2 h-14 w-14 -translate-x-1/2 -translate-y-1/2 animate-ping rounded-full border-2 border-emerald-300"
                />
              )}

              {/* Core Interactive Pin */}
              <span
                className={`relative flex items-center justify-center rounded-full border-2 font-mono text-[10px] font-bold shadow-lg transition ${
                  isSelected
                    ? "border-white ring-4 ring-emerald-400/40"
                    : "border-slate-950/90"
                }`}
                style={{
                  width: `${coreSize}px`,
                  height: `${coreSize}px`,
                  backgroundColor: isResolved ? "#10b981" : cat.dotColor,
                  color: "#05080b",
                  boxShadow: isResolved
                    ? "0 0 12px rgba(16,185,129,0.5)"
                    : `0 0 18px ${severity.ringColor}99`,
                }}
              >
                {isResolved ? (
                  <CheckCircle2 className="h-3 w-3 text-slate-950" />
                ) : (
                  issue.confirmations_count
                )}
              </span>
            </button>
          );
        })}

        {/* Hover Floating Preview Card */}
        {hoveredIssue && !pinDropMode && (
          <div className="pointer-events-none absolute bottom-3 left-3 z-40 max-w-xs rounded-xl border border-slate-700/90 bg-slate-950/95 p-3 shadow-2xl backdrop-blur">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1 font-medium text-emerald-300">
                <MapPin className="h-3 w-3" />
                {hoveredIssue.area}
              </span>
              <span className="font-mono font-semibold text-amber-300">
                {hoveredIssue.confirmations_count} confirmed
              </span>
            </div>
            <p className="mt-1 line-clamp-1 text-xs font-semibold text-white">
              {hoveredIssue.title}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Click pin to verify or view timeline
            </p>
          </div>
        )}

        {/* Pin Drop Mode Instruction Banner */}
        {pinDropMode && (
          <div className="pointer-events-none absolute left-1/2 top-3 z-40 -translate-x-1/2 rounded-full border border-emerald-400/70 bg-slate-950/90 px-4 py-1.5 text-xs font-medium text-emerald-200 shadow-lg backdrop-blur">
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
              Click anywhere on the Peshawar map to report an issue at that exact spot
            </span>
          </div>
        )}

        {/* Bottom-Right Severity Legend */}
        <div className="pointer-events-none absolute bottom-3 right-3 z-30 hidden items-center gap-3 rounded-lg border border-slate-800/90 bg-slate-950/85 px-2.5 py-1.5 text-[10px] text-slate-300 backdrop-blur sm:flex">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-rose-500" /> Critical (6+)
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-amber-400" /> Verified (3–5)
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-sky-400" /> New (1–2)
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-emerald-400" /> Resolved
          </span>
        </div>
      </div>

      {/* Quick Neighborhood Pulse Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto border-t border-slate-800/80 bg-slate-950/60 px-3 py-2">
        <span className="inline-flex shrink-0 items-center gap-1 pr-1 text-[11px] font-medium text-slate-400">
          <Radio className="h-3 w-3 text-emerald-400" /> Hotspots:
        </span>
        <button
          type="button"
          onClick={() => onSelectArea(null)}
          className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium transition ${
            selectedArea === null
              ? "bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-500/50"
              : "bg-slate-900/70 text-slate-400 hover:text-slate-200"
          }`}
        >
          All Peshawar
        </button>
        {PESHAWAR_NEIGHBORHOODS.slice(0, 8).map((n) => {
          const count = activeIssues.filter((i) => i.area === n.name).length;
          const active = selectedArea === n.name;
          return (
            <button
              key={n.name}
              type="button"
              onClick={() => onSelectArea(active ? null : n.name)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium transition ${
                active
                  ? "bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-500/50"
                  : "bg-slate-900/70 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              }`}
            >
              <span>{n.name}</span>
              {count > 0 && (
                <span className="rounded-full bg-emerald-500/20 px-1.5 text-[10px] font-mono text-emerald-300">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
