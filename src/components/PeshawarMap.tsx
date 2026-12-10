"use client";

import { useState, type MouseEvent } from "react";
import { Check, Crosshair, MapPin, Sparkles } from "lucide-react";
import {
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

const ROAD_ARTERIES: { name: string; points: [number, number][]; primary?: boolean }[] = [
  {
    name: "University Rd / GT Rd (BRT Spine)",
    primary: true,
    points: [
      [33.9912, 71.4485],
      [33.9998, 71.4805],
      [34.0005, 71.4985],
      [34.0022, 71.5125],
      [34.0052, 71.5392],
      [34.0095, 71.5735],
      [34.0172, 71.5922],
    ],
  },
  {
    name: "Ring Road Orbital",
    primary: true,
    points: [
      [33.9912, 71.4485],
      [33.9765, 71.479],
      [33.9725, 71.5345],
      [33.978, 71.582],
      [34.0172, 71.5922],
      [34.0342, 71.5845],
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
    <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/50">
      {/* Map Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-950/60 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          <span className="text-xs font-medium text-zinc-200">
            Peshawar Live Map
          </span>
          <span className="hidden font-mono text-[11px] text-zinc-500 sm:inline">
            34.0151° N, 71.5249° E
          </span>
        </div>

        <div className="flex items-center gap-2">
          {selectedArea && (
            <button
              type="button"
              onClick={() => onSelectArea(null)}
              className="rounded-md border border-zinc-700 bg-zinc-800 px-2 py-1 text-xs font-medium text-zinc-200 transition hover:bg-zinc-700"
            >
              {selectedArea} ×
            </button>
          )}
          <button
            type="button"
            onClick={() => setPinDropMode((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition ${
              pinDropMode
                ? "border-emerald-500 bg-emerald-500 text-zinc-950"
                : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700 hover:text-zinc-100"
            }`}
          >
            <Crosshair className="h-3.5 w-3.5" />
            <span>{pinDropMode ? "Tap map to pin" : "Pin on map"}</span>
          </button>
        </div>
      </div>

      {/* Clean Dark Vector Canvas */}
      <div
        onClick={handleCanvasClick}
        className={`relative aspect-[4/3] w-full select-none overflow-hidden bg-[#0b0c10] sm:aspect-[16/10] ${
          pinDropMode ? "cursor-crosshair" : "cursor-default"
        }`}
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)",
          backgroundSize: "40px 40px",
        }}
      >
        {/* Clean Peshawar Road Arteries SVG */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          {ROAD_ARTERIES.map((road) => (
            <polyline
              key={road.name}
              points={buildPolyline(road.points)}
              fill="none"
              stroke={
                road.primary
                  ? "rgba(161, 161, 170, 0.22)"
                  : "rgba(113, 113, 122, 0.16)"
              }
              strokeWidth={road.primary ? "0.7" : "0.45"}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
        </svg>

        {/* Neighborhood Anchor Labels */}
        {PESHAWAR_NEIGHBORHOODS.map((n) => {
          const { x, y } = projectToMap(n.lat, n.lng);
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
              className="absolute -translate-x-1/2 -translate-y-1/2"
              title={`${n.name} (${n.zone}) — click to filter`}
            >
              <span
                className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium transition sm:text-[11px] ${
                  isSelected
                    ? "bg-zinc-100 text-zinc-950 shadow-sm"
                    : "bg-zinc-950/75 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
                }`}
              >
                {n.name}
              </span>
            </button>
          );
        })}

        {/* Clean Issue Pins */}
        {issues.map((issue) => {
          const { x, y } = projectToMap(issue.lat, issue.lng);
          const severity = getSeverityLevel(issue.confirmations_count, issue.status);
          const isSelected = selectedIssueId === issue.id;
          const isJustUpdated = recentlyUpdatedIds.has(issue.id);
          const isResolved = issue.status === "resolved";

          const sizePx = isResolved
            ? 20
            : Math.min(30, 20 + Math.floor(issue.confirmations_count * 1.4));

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
              className={`group absolute -translate-x-1/2 -translate-y-1/2 transition-transform duration-200 ${
                isSelected ? "z-30 scale-115" : "z-20 hover:z-30 hover:scale-110"
              }`}
              aria-label={`${issue.title} (${issue.confirmations_count} confirmations)`}
            >
              {/* Subtle sonar pulse only for verified/critical active issues */}
              {!isResolved && issue.confirmations_count >= 3 && (
                <span
                  className="animate-pulse-ring pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full"
                  style={{
                    width: `${sizePx + 10}px`,
                    height: `${sizePx + 10}px`,
                    border: `1.5px solid ${severity.ringColor}`,
                  }}
                />
              )}

              {isJustUpdated && (
                <span className="pointer-events-none absolute left-1/2 top-1/2 h-11 w-11 -translate-x-1/2 -translate-y-1/2 animate-ping rounded-full border border-emerald-400" />
              )}

              <span
                className={`relative flex items-center justify-center rounded-full border-2 font-mono text-[11px] font-semibold shadow-md transition ${
                  isSelected
                    ? "border-white ring-2 ring-emerald-400/50"
                    : "border-zinc-950"
                }`}
                style={{
                  width: `${sizePx}px`,
                  height: `${sizePx}px`,
                  backgroundColor: severity.ringColor,
                  color: "#09090b",
                }}
              >
                {isResolved ? (
                  <Check className="h-3 w-3 stroke-[2.5]" />
                ) : (
                  issue.confirmations_count
                )}
              </span>
            </button>
          );
        })}

        {/* Hover Preview Card */}
        {hoveredIssue && !pinDropMode && (
          <div className="pointer-events-none absolute bottom-3 left-3 z-40 max-w-xs rounded-lg border border-zinc-800 bg-zinc-950/95 p-3 shadow-xl backdrop-blur">
            <div className="flex items-center justify-between gap-3 text-[11px]">
              <span className="inline-flex items-center gap-1 font-medium text-zinc-300">
                <MapPin className="h-3 w-3 text-emerald-400" />
                {hoveredIssue.area}
              </span>
              <span className="font-mono font-medium text-zinc-400">
                {hoveredIssue.confirmations_count} confirmed
              </span>
            </div>
            <p className="mt-1 line-clamp-1 text-xs font-medium text-zinc-50">
              {hoveredIssue.title}
            </p>
          </div>
        )}

        {/* Pin Drop Mode Banner */}
        {pinDropMode && (
          <div className="pointer-events-none absolute left-1/2 top-3 z-40 -translate-x-1/2 whitespace-nowrap rounded-full border border-zinc-700 bg-zinc-950/95 px-3.5 py-1.5 text-xs font-medium text-zinc-100 shadow-lg">
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
              Click anywhere on map to place pin
            </span>
          </div>
        )}

        {/* Clean Severity Legend */}
        <div className="pointer-events-none absolute bottom-3 right-3 z-30 hidden items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-950/90 px-2.5 py-1.5 text-[11px] text-zinc-400 sm:flex">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-rose-500" /> Critical (6+)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-500" /> Verified (3–5)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-sky-400" /> Active (1–2)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" /> Resolved
          </span>
        </div>
      </div>

      {/* Neighborhood Filter Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto border-t border-zinc-800 bg-zinc-950/50 px-3 py-2">
        <button
          type="button"
          onClick={() => onSelectArea(null)}
          className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition ${
            selectedArea === null
              ? "bg-zinc-100 text-zinc-950"
              : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
          }`}
        >
          All Areas
        </button>
        {PESHAWAR_NEIGHBORHOODS.slice(0, 8).map((n) => {
          const count = activeIssues.filter((i) => i.area === n.name).length;
          const active = selectedArea === n.name;
          return (
            <button
              key={n.name}
              type="button"
              onClick={() => onSelectArea(active ? null : n.name)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                active
                  ? "bg-zinc-100 text-zinc-950"
                  : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
              }`}
            >
              <span>{n.name}</span>
              {count > 0 && (
                <span
                  className={`font-mono text-[10px] ${
                    active ? "text-zinc-600" : "text-zinc-500"
                  }`}
                >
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
