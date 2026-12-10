"use client";

import { useState, type MouseEvent } from "react";
import {
  ArrowRight,
  Check,
  Crosshair,
  Flame,
  MapPin,
  Sparkles,
  X,
} from "lucide-react";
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
  selectedIssue: Issue | null;
  selectedArea: string | null;
  confirmedIds: Set<string>;
  busyIssueIds: Set<string>;
  onSelectIssue: (issue: Issue | null) => void;
  onOpenDetail: (issue: Issue) => void;
  onToggleConfirm: (issue: Issue) => void;
  onSelectArea: (area: string | null) => void;
  onQuickReportAtLocation: (coords: {
    lat: number;
    lng: number;
    area: string;
  }) => void;
  recentlyUpdatedIds: Set<string>;
}

const ROAD_ARTERIES: {
  name: string;
  points: [number, number][];
  brt?: boolean;
  primary?: boolean;
}[] = [
  {
    name: "University Rd / GT Rd (BRT Corridor)",
    primary: true,
    brt: true,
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
    name: "Ring Road",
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
  selectedIssue,
  selectedArea,
  confirmedIds,
  busyIssueIds,
  onSelectIssue,
  onOpenDetail,
  onToggleConfirm,
  onSelectArea,
  onQuickReportAtLocation,
  recentlyUpdatedIds,
}: PeshawarMapProps) {
  const [hoveredIssue, setHoveredIssue] = useState<Issue | null>(null);
  const [pinDropMode, setPinDropMode] = useState(false);

  const activeIssues = issues.filter((i) => i.status === "active");
  const previewCardIssue = selectedIssue || (!pinDropMode ? hoveredIssue : null);

  function handleCanvasClick(e: MouseEvent<HTMLDivElement>) {
    if (!pinDropMode) {
      if (selectedIssue) onSelectIssue(null);
      return;
    }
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
    <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs">
      {/* Warm Daylight Map Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200/80 bg-white px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
          <span className="text-sm font-semibold text-stone-900">
            Peshawar Neighborhood Map
          </span>
          <span className="hidden text-xs text-stone-500 sm:inline">
            · Click a pin to verify or drop your own
          </span>
        </div>

        <div className="flex items-center gap-2">
          {selectedArea && (
            <button
              type="button"
              onClick={() => onSelectArea(null)}
              className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 transition hover:bg-emerald-100"
            >
              {selectedArea} ×
            </button>
          )}
          <button
            type="button"
            onClick={() => setPinDropMode((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
              pinDropMode
                ? "border-emerald-600 bg-emerald-600 text-white shadow-sm"
                : "border-stone-200 bg-stone-50 text-stone-700 hover:border-stone-300 hover:bg-stone-100"
            }`}
          >
            <Crosshair className="h-3.5 w-3.5" />
            <span>{pinDropMode ? "Tap map to place pin" : "Drop a pin"}</span>
          </button>
        </div>
      </div>

      {/* Daylight Map Canvas (Warm Apple/Google Maps Feel) */}
      <div
        onClick={handleCanvasClick}
        className={`relative aspect-[4/3] w-full select-none overflow-hidden bg-[#eef2ee] sm:aspect-[16/10] ${
          pinDropMode ? "cursor-crosshair" : "cursor-default"
        }`}
        style={{
          backgroundImage:
            "radial-gradient(circle at 22% 45%, rgba(167, 243, 208, 0.35) 0%, transparent 28%), radial-gradient(circle at 58% 46%, rgba(187, 247, 208, 0.32) 0%, transparent 22%), linear-gradient(to right, rgba(120,113,108,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(120,113,108,0.06) 1px, transparent 1px)",
          backgroundSize: "100% 100%, 100% 100%, 44px 44px, 44px 44px",
        }}
      >
        {/* Clean Light Roads & BRT Spine */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          {/* Soft road border casing */}
          {ROAD_ARTERIES.map((road) => (
            <polyline
              key={`${road.name}-casing`}
              points={buildPolyline(road.points)}
              fill="none"
              stroke="#d6d3d1"
              strokeWidth={road.primary ? "1.65" : "1.1"}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
          {/* Clean white road surface */}
          {ROAD_ARTERIES.map((road) => (
            <polyline
              key={road.name}
              points={buildPolyline(road.points)}
              fill="none"
              stroke={road.brt ? "#ffffff" : "#fafaf9"}
              strokeWidth={road.primary ? "1.1" : "0.7"}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
          {/* Subtle BRT Green Line along University Rd */}
          {ROAD_ARTERIES.filter((r) => r.brt).map((road) => (
            <polyline
              key={`${road.name}-brt`}
              points={buildPolyline(road.points)}
              fill="none"
              stroke="rgba(5, 150, 105, 0.35)"
              strokeWidth="0.35"
              strokeDasharray="1.2 1.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
        </svg>

        {/* Neighborhood Labels */}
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
              title={`Filter by ${n.name}`}
            >
              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-tight shadow-xs transition sm:text-[11px] ${
                  isSelected
                    ? "bg-stone-900 text-white"
                    : "border border-stone-200/80 bg-white/85 text-stone-600 backdrop-blur-xs hover:bg-white hover:text-stone-900"
                }`}
              >
                {n.name}
              </span>
            </button>
          );
        })}

        {/* Tactile Map Pins */}
        {issues.map((issue) => {
          const { x, y } = projectToMap(issue.lat, issue.lng);
          const severity = getSeverityLevel(issue.confirmations_count, issue.status);
          const isSelected = selectedIssue?.id === issue.id;
          const isJustUpdated = recentlyUpdatedIds.has(issue.id);
          const isResolved = issue.status === "resolved";

          const sizePx = isResolved
            ? 24
            : Math.min(34, 24 + Math.floor(issue.confirmations_count * 1.4));

          return (
            <button
              key={issue.id}
              type="button"
              onClick={(ev) => {
                if (pinDropMode) return;
                ev.stopPropagation();
                onSelectIssue(isSelected ? null : issue);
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
              {!isResolved && issue.confirmations_count >= 3 && (
                <span
                  className="animate-pulse-ring pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full"
                  style={{
                    width: `${sizePx + 10}px`,
                    height: `${sizePx + 10}px`,
                    backgroundColor: `${severity.ringColor}28`,
                  }}
                />
              )}

              {isJustUpdated && (
                <span className="pointer-events-none absolute left-1/2 top-1/2 h-11 w-11 -translate-x-1/2 -translate-y-1/2 animate-ping rounded-full border-2 border-emerald-600" />
              )}

              <span
                className={`relative flex items-center justify-center rounded-full border-2 border-white text-[11px] font-bold shadow-md transition ${
                  isSelected ? "ring-3 ring-emerald-500/40" : ""
                }`}
                style={{
                  width: `${sizePx}px`,
                  height: `${sizePx}px`,
                  backgroundColor: severity.ringColor,
                  color: "#ffffff",
                }}
              >
                {isResolved ? (
                  <Check className="h-3.5 w-3.5 stroke-[2.75]" />
                ) : (
                  issue.confirmations_count
                )}
              </span>
            </button>
          );
        })}

        {/* Interactive Map Popup Card (Supports direct 1-tap Still Happening!) */}
        {previewCardIssue && !pinDropMode && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-3 left-3 right-3 z-40 rounded-xl border border-stone-200 bg-white/95 p-3.5 shadow-xl backdrop-blur-md sm:right-auto sm:w-80"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                <MapPin className="h-3 w-3" />
                {previewCardIssue.area}
              </span>
              {selectedIssue && (
                <button
                  type="button"
                  onClick={() => onSelectIssue(null)}
                  className="rounded p-0.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                  aria-label="Close pin popup"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <p className="mt-1 line-clamp-2 text-xs font-semibold leading-snug text-stone-900">
              {previewCardIssue.title}
            </p>

            {selectedIssue ? (
              <div className="mt-2.5 flex items-center gap-2">
                {selectedIssue.status === "active" && (
                  <button
                    type="button"
                    disabled={busyIssueIds.has(selectedIssue.id)}
                    onClick={() => onToggleConfirm(selectedIssue)}
                    className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                      confirmedIds.has(selectedIssue.id)
                        ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200"
                        : "bg-amber-500 text-white hover:bg-amber-600"
                    }`}
                  >
                    <Flame className="h-3.5 w-3.5" />
                    <span>
                      {confirmedIds.has(selectedIssue.id)
                        ? `Confirmed · ${selectedIssue.confirmations_count}`
                        : `Still happening · ${selectedIssue.confirmations_count}`}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onOpenDetail(selectedIssue)}
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                >
                  <span>Details</span>
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            ) : (
              <p className="mt-1 text-[11px] text-stone-500">
                Confirmed by {previewCardIssue.confirmations_count} neighbors · Click pin
              </p>
            )}
          </div>
        )}

        {/* Pin Drop Instruction */}
        {pinDropMode && (
          <div className="pointer-events-none absolute left-1/2 top-3 z-40 -translate-x-1/2 whitespace-nowrap rounded-full border border-emerald-200 bg-white/95 px-4 py-1.5 text-xs font-semibold text-emerald-800 shadow-md">
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
              Tap anywhere on Peshawar to report an issue there
            </span>
          </div>
        )}

        {/* Legend */}
        <div className="pointer-events-none absolute bottom-3 right-3 z-30 hidden items-center gap-3 rounded-lg border border-stone-200/90 bg-white/90 px-2.5 py-1.5 text-[11px] font-medium text-stone-600 shadow-xs backdrop-blur-xs md:flex">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-600" /> Urgent (6+)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-600" /> Confirmed (3–5)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-600" /> Reported
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> Resolved
          </span>
        </div>
      </div>

      {/* Quick Neighborhood Filter Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto border-t border-stone-200/80 bg-stone-50/80 px-3 py-2.5">
        <button
          type="button"
          onClick={() => onSelectArea(null)}
          className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition ${
            selectedArea === null
              ? "bg-stone-900 text-white"
              : "bg-white text-stone-600 ring-1 ring-stone-200 hover:text-stone-900"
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
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition ${
                active
                  ? "bg-stone-900 text-white"
                  : "bg-white text-stone-600 ring-1 ring-stone-200 hover:bg-stone-100 hover:text-stone-900"
              }`}
            >
              <span>{n.name}</span>
              {count > 0 && (
                <span
                  className={`rounded-full px-1.5 text-[10px] font-semibold ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-stone-100 text-stone-700"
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
